use anchor_lang::{prelude::*, solana_program::keccak};

// Local source identity only. Set the audited mainnet program key before deployment.
declare_id!("4wBqpZM9xaSheZzJSMawUKKwhdpChKbZ5eu5ky4Vigw");

const COMMITMENT_DOMAIN: &[u8] = b"QSHIFT_SOLANA_VAULT_V1";
const MIN_RECOVERY_DELAY: u64 = 300;
const MAX_RECOVERY_DELAY: u64 = 31_536_000;

#[program]
pub mod qshift_vault {
    use super::*;

    pub fn create_vault(
        ctx: Context<CreateVault>,
        recovery: Pubkey,
        commitment: [u8; 32],
        recovery_delay: u64,
        salt: [u8; 32],
    ) -> Result<()> {
        require!(recovery != ctx.accounts.owner.key(), VaultError::InvalidRecovery);
        require!(ctx.accounts.recovery.key() == recovery, VaultError::InvalidRecovery);
        require!(commitment != [0u8; 32], VaultError::InvalidCommitment);
        require!(
            (MIN_RECOVERY_DELAY..=MAX_RECOVERY_DELAY).contains(&recovery_delay),
            VaultError::InvalidDelay
        );

        let vault = &mut ctx.accounts.vault;
        vault.owner = ctx.accounts.owner.key();
        vault.recovery = recovery;
        vault.commitment = commitment;
        vault.recovery_delay = recovery_delay;
        vault.salt = salt;
        vault.recovery_requested_at = 0;
        vault.closed = false;
        vault.bump = ctx.bumps.vault;
        Ok(())
    }

    pub fn withdraw(ctx: Context<Withdraw>, secret: [u8; 32]) -> Result<()> {
        // Read the PDA key before taking the mutable borrow: reading it through
        // `ctx.accounts.vault` while `vault` is live is a borrow-check error.
        let vault_key = ctx.accounts.vault.key();
        let vault = &mut ctx.accounts.vault;
        require!(!vault.closed, VaultError::VaultClosed);
        require!(matches_secret(vault, &vault_key, &secret), VaultError::InvalidSecret);
        close_and_send_native(vault, &ctx.accounts.recovery)
    }

    pub fn request_recovery(ctx: Context<RequestRecovery>, secret: [u8; 32]) -> Result<()> {
        let vault_key = ctx.accounts.vault.key();
        let vault = &mut ctx.accounts.vault;
        require!(!vault.closed, VaultError::VaultClosed);
        require!(matches_secret(vault, &vault_key, &secret), VaultError::InvalidSecret);
        require!(vault.recovery_requested_at == 0, VaultError::RecoveryAlreadyRequested);
        vault.recovery_requested_at = Clock::get()?.unix_timestamp;
        Ok(())
    }

    pub fn execute_recovery(ctx: Context<ExecuteRecovery>, secret: [u8; 32]) -> Result<()> {
        let vault_key = ctx.accounts.vault.key();
        let vault = &mut ctx.accounts.vault;
        require!(!vault.closed, VaultError::VaultClosed);
        require!(matches_secret(vault, &vault_key, &secret), VaultError::InvalidSecret);
        require!(vault.recovery_requested_at > 0, VaultError::RecoveryNotRequested);
        let available_at = vault
            .recovery_requested_at
            .checked_add(vault.recovery_delay as i64)
            .ok_or(VaultError::InvalidDelay)?;
        require!(Clock::get()?.unix_timestamp >= available_at, VaultError::RecoveryDelayNotElapsed);
        close_and_send_native(vault, &ctx.accounts.recovery)
    }
}

fn matches_secret(vault: &Vault, vault_address: &Pubkey, secret: &[u8; 32]) -> bool {
    keccak::hashv(&[
        COMMITMENT_DOMAIN,
        vault_address.as_ref(),
        secret.as_ref(),
        vault.recovery.as_ref(),
    ]).0 == vault.commitment
}

fn close_and_send_native(vault: &mut Account<'_, Vault>, recovery: &AccountInfo<'_>) -> Result<()> {
    vault.closed = true;
    vault.recovery_requested_at = 0;

    let vault_info = vault.to_account_info();
    let amount = **vault_info.lamports.borrow();
    let recovery_balance = recovery
        .lamports()
        .checked_add(amount)
        .ok_or(VaultError::TransferFailed)?;
    **vault_info.lamports.borrow_mut() = 0;
    **recovery.lamports.borrow_mut() = recovery_balance;
    Ok(())
}

#[derive(Accounts)]
#[instruction(recovery: Pubkey, commitment: [u8; 32], recovery_delay: u64, salt: [u8; 32])]
pub struct CreateVault<'info> {
    #[account(mut)]
    pub owner: Signer<'info>,
    #[account(
        init,
        payer = owner,
        space = Vault::LEN,
        seeds = [b"vault", owner.key().as_ref(), salt.as_ref()],
        bump
    )]
    pub vault: Account<'info, Vault>,
    /// CHECK: Only its public key is stored as the fixed recovery destination.
    pub recovery: AccountInfo<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Withdraw<'info> {
    pub owner: Signer<'info>,
    #[account(mut, has_one = owner @ VaultError::NotOwner)]
    pub vault: Account<'info, Vault>,
    /// CHECK: Address is constrained by the vault and receives native SOL only.
    #[account(mut, address = vault.recovery @ VaultError::InvalidRecovery)]
    pub recovery: AccountInfo<'info>,
}

#[derive(Accounts)]
pub struct RequestRecovery<'info> {
    pub payer: Signer<'info>,
    #[account(mut)]
    pub vault: Account<'info, Vault>,
}

#[derive(Accounts)]
pub struct ExecuteRecovery<'info> {
    pub payer: Signer<'info>,
    #[account(mut)]
    pub vault: Account<'info, Vault>,
    /// CHECK: Address is constrained by the vault and receives native SOL only.
    #[account(mut, address = vault.recovery @ VaultError::InvalidRecovery)]
    pub recovery: AccountInfo<'info>,
}

#[account]
pub struct Vault {
    pub owner: Pubkey,
    pub recovery: Pubkey,
    pub commitment: [u8; 32],
    pub recovery_delay: u64,
    pub salt: [u8; 32],
    pub recovery_requested_at: i64,
    pub closed: bool,
    pub bump: u8,
}

impl Vault {
    // Keep this serialization order aligned with server/services/sync.ts and verify.ts:
    // timestamp at byte 144, closed flag at byte 152.
    pub const LEN: usize = 8 + 32 + 32 + 32 + 8 + 32 + 8 + 1 + 1;
}

#[error_code]
pub enum VaultError {
    #[msg("The recovery destination must differ from the owner")]
    InvalidRecovery,
    #[msg("The recovery commitment is invalid")]
    InvalidCommitment,
    #[msg("The recovery delay is outside the supported range")]
    InvalidDelay,
    #[msg("The vault is closed")]
    VaultClosed,
    #[msg("The recovery secret is invalid")]
    InvalidSecret,
    #[msg("Only the vault owner may use immediate withdrawal")]
    NotOwner,
    #[msg("Recovery has already been requested")]
    RecoveryAlreadyRequested,
    #[msg("Recovery has not been requested")]
    RecoveryNotRequested,
    #[msg("The recovery delay has not elapsed")]
    RecoveryDelayNotElapsed,
    #[msg("The native balance transfer failed")]
    TransferFailed,
}
