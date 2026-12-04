# QSHIFT no X — Lançamento do token

**Vídeo:** `videos/out/qshift-08-token-live.mp4` (40 s, 1080×1080, cortes em 120 BPM)

Roteiro: "$ deploy QSHIFT --network elysium" → "✓ contract confirmed" → **"QSHIFT IS LIVE."** → "Real utility. From day one. Not a roadmap. It works right now." → um token no Elysium protegendo cofres na Solana e no Ethereum → as 5 funções (queimar 1 QSHIFT, a queima leva a marca do cofre, monitoramento ligado, alertas por e-mail, Q-Score 100) → "Verified on-chain" → "Your exit never needs it" (0 QSHIFT para sacar, recuperar ou desligar) → "Every activation burns 1 QSHIFT. Forever." → contrato oficial e "Activate your monitoring →".

Tudo o que o vídeo afirma vem do código (`TokenPage.tsx`, `server/services/token.ts`, README) e da página `quantumshift.fast/app/token`.

---

## Checklist do dia do lançamento

1. **Ligue tudo na Vercel:** `VITE_QSHIFT_TOKEN` (o endereço do contrato), `VITE_EVM_FACTORY_ADDRESS`, `VITE_SOLANA_PROGRAM_ID`, `CRON_SECRET`, `RESEND_API_KEY` e `ALERT_EMAIL_FROM`.
2. **Confira:** abra `https://www.quantumshift.fast/api/trpc/qshift.deploymentStatus`. `qshiftToken`, `ethereumVaults`, `solanaVaults`, `serverMonitoring` e `emailAlerts` precisam estar `true`.
3. **Faça você mesmo uma queima de teste** num cofre seu e veja o contador "Verified burned" da página `/app/token` subir. O vídeo diz "it works right now"; é esse teste que garante isso.
4. **Me mande o endereço do contrato.** Eu coloco no quadro final do vídeo (hoje ele mostra `quantumshift.fast/app/token` no lugar do endereço) e renderizo de novo em 1 minuto. Para fazer sozinho: preencha `const CONTRACT = ''` em `videos/08-token-live.html` e rode `node render.cjs 08-token-live.html out/qshift-08-token-live.mp4` dentro de `videos/`.
5. **Poste o vídeo, responda com o contrato e fixe o post.**

## Regras deste lançamento

- **Pode:** "live", "from day one", "it works right now", tudo o que o token faz, "every activation burns 1 QSHIFT", "one supply, one chain, no bridge".
- **Nunca:** preço, "buy now", "100x", "moon", listagem, airdrop, pré-venda, retorno, "deflationary". Golpistas copiam lançamentos de token na hora; o post oficial precisa ser o mais limpo do feed.
- **Fornecimento:** a página do token mostra "1 bilhão planejado". Só cite o número depois de conferir que o contrato implantado bate com ele.
- **Sempre:** o endereço oficial só em post do perfil oficial e no site. Avise que vocês nunca mandam DM.

---

## Post principal (com o vídeo)

```text
QSHIFT is live.

Real utility from day one:
→ Burn 1 QSHIFT to turn on 24/7 monitoring for your vault
→ Email alerts if anyone starts a recovery
→ Q-Score: 100

Solana + Ethereum vaults. One token on Elysium.

Your exit never needs it.
```

## Resposta no próprio post (contrato oficial)

Troque `<CONTRACT>` pelo endereço.

```text
Official QSHIFT contract (Elysium):
<CONTRACT>

Verify it only at https://quantumshift.fast/app/token

We never DM. Anyone selling a "presale" is a scammer.
```

## Thread (logo depois, ou no dia seguinte)

```text
What the QSHIFT token does, from day one. 🧵
```

```text
1. Burn 1 QSHIFT on Elysium → 24/7 monitoring turns on for your vault, on Solana or Ethereum.

The token leaves circulation. It never goes to us.
```

```text
2. Every burn is stamped with your vault.

It can't be reused for another vault, and the vault owner signs the activation.
```

```text
3. Verified on-chain before it counts:

✓ official contract
✓ exact amount
✓ confirmed and final
✓ signed by the vault owner
```

```text
4. Monitoring on = your vault checked around the clock, plus an email if anyone starts a recovery.

Your Q-Score goes to 100.
```

```text
5. Your exit never needs the token.

Withdraw: 0 QSHIFT
Recover: 0 QSHIFT
Switch off monitoring: 0 QSHIFT

Utility, not a toll.
```

```text
6. One supply. One chain. No bridge.

Every verified burn is public:
https://quantumshift.fast/app/token
```
