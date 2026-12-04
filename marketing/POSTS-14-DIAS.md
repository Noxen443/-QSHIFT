# QSHIFT no X — Calendário de 14 dias

Cada bloco cinza é **um post**, pronto para copiar e colar. Numa thread, cada bloco é um tweet, na ordem.
Horário sugerido: **post principal 14:00 UTC (11:00 em Brasília)**, **resposta/complemento 19:00 UTC (16:00 em Brasília)**.
Todos os textos têm até 280 caracteres, já contando o link como 23.

> Antes de publicar, releia as regras da seção 5 da [estratégia](ESTRATEGIA-X.md). O resumo: nada de "live" para os cofres, nada de preço ou pré-venda de token, nada de "quantum-proof".

---

## Semana 1 — Apresentar o problema e a marca

### Dia 1 · Thread fixada (fixe no perfil)
**Mídia no tweet 1:** `videos/out/qshift-01-one-key-teaser.mp4`

```text
One seed phrase. One hot wallet. One device.

That's not a security model. It's a single point of failure with a portfolio attached.

We're building QSHIFT: an independent exit plan for your crypto. 🧵
```

```text
QSHIFT separates everyday wallet access from the ability to empty a vault.

A vault needs two proofs:
→ your owner wallet
→ a recovery secret generated on your device, never sent to us

One leaked factor is not the whole vault.
```

```text
Every vault has a recovery address fixed at creation.

Lose the owner wallet? The secret starts a timelocked recovery that can only pay out to that address.

No support override. No destination swap. Not even we can change it.
```

```text
The token activates monitoring. It never buys back access to your assets.

Withdraw: 0 QSHIFT
Timed recovery: 0 QSHIFT
Disable monitoring: 0 QSHIFT

Security software should never hold your exit hostage.
```

```text
What we won't do:

✕ hold your keys
✕ token-gate your exit
✕ sell you a quantum countdown

QSHIFT doesn't make Solana or Ethereum quantum-proof. Nothing at the app layer can. It adds vault-level rules to what you put inside.
```

```text
Live means live. Pending means pending.

✓ Live now: Q-Score, a read-only mainnet scanner for any SOL or ETH address
⏳ Pending: vault deployment + a security review before any real funds

Try the scanner, no wallet connection:
https://qshift-flax.vercel.app
```

```text
Follow to watch it ship.

We post the build log, the architecture and the boring security details. In public.
```

---

### Dia 2 · Enquete
**Mídia:** nenhuma (enquete do X, duração 24 h)

```text
Your main wallet gets compromised tonight.

What's the plan?
```
**Opções da enquete:** `Seed in a drawer` · `Race the attacker` · `Hardware / multisig` · `There is no plan`

**Resposta no próprio post (19:00 UTC):**
```text
This is the gap QSHIFT is built for: a second factor plus a recovery route you set before the emergency, not during it.

Your bags can be safe. Your access can still be cooked.
```

---

### Dia 3 · Vídeo de demonstração (prova de produto)
**Mídia:** `videos/out/qshift-03-qscore-live-demo.mp4`

```text
This wallet holds 12,642 ETH.
Its exit plan score: 0/100.

It's 0x…dEaD, the Ethereum burn address. Nobody can ever move those coins.

Funds without access are just a number. Check any address, read-only:
https://qshift-flax.vercel.app/app/security
```

**Resposta no próprio post (obrigatória, é a nota honesta):**
```text
Honest note: every wallet scores 0 right now. The score counts confirmed QSHIFT vaults, and vaults aren't deployed yet.

The scan still reads balance, account type and public activity. No signature, no approval.
```

---

### Dia 4 · Thread educativa
**Mídia no tweet 1:** `imagens/post-access-cooked.png`

```text
5 boring ways people lose access to their crypto.

No elite hacker required. 🧵
```

```text
1. The seed backup was a photo. On the phone that just died.
```

```text
2. The seed was written down once and kept next to the device.

One fire, flood or break-in takes both.
```

```text
3. One bad approval.

The key is fine. The funds are gone.
```

```text
4. A compromised browser extension.

One hot key controlled everything, so the attacker controls everything.
```

```text
5. Nobody else knows the plan.

If something happens to you, your family inherits a locked box.
```

```text
The pattern: one secret controls everything, and there's no route out decided in advance.

The fix: separate factors, a fixed recovery destination and a delay that gives you time to react.

That's the design behind QSHIFT vaults (pending deployment).
```

---

### Dia 5 · Vídeo explicador
**Mídia:** `videos/out/qshift-02-how-it-works.mp4`

```text
How a QSHIFT exit works, in 39 seconds:

01 The secret is born in your browser. Only a commitment goes on-chain.
02 The vault has an address before it exists.
03 Withdraw = owner signature + secret.
04 Lost the wallet? Timed recovery to a fixed address.
```

**Resposta no próprio post:**
```text
Design preview: vaults are pending official deployment and a security review.

Full architecture, layer by layer:
https://qshift-flax.vercel.app/#flow
```

---

### Dia 6 · Status (construindo em público)
**Mídia:** nenhuma (texto puro funciona bem aqui)

```text
Live means live. Pending means pending.

Today:
✓ Q-Score mainnet reader (SOL + ETH)
✓ JSON scan reports
✓ Public registry of confirmed vaults and burns

Not yet:
⏳ Ethereum vault factory
⏳ Solana vault program
⏳ QSHIFT mint
⏳ Security review
```

**Resposta no próprio post:**
```text
No real funds before that last line is done.

We'd rather ship late than ship a vault we haven't had reviewed.
```

---

### Dia 7 · Post leve (domingo)
**Mídia:** nenhuma

```text
Bull market security model:
• 1 seed phrase
• 1 hot wallet
• 1 browser extension
• 0 plan B

Bear market security model:
• same
• plus regret
```

**Resposta no próprio post:**
```text
See what your setup actually looks like. Read-only, no wallet connection:
https://qshift-flax.vercel.app/app/security
```

---

## Semana 2 — Credibilidade e profundidade

### Dia 8 · Princípio do token + alerta contra golpe
**Mídia:** `imagens/post-zero-token-exit.png`

```text
Security software should never hold your exit hostage.

In QSHIFT:
→ withdrawal: 0 QSHIFT
→ timed recovery: 0 QSHIFT
→ disabling monitoring: 0 QSHIFT

The token only activates monitoring. It never sits between you and your assets.
```

**Resposta no próprio post (importante, previne golpe):**
```text
PSA: the official QSHIFT mint is not deployed yet.

Anyone DMing you a "QSHIFT presale", airdrop or token link is a scammer. We will never ask for your seed phrase. Ever.
```

---

### Dia 9 · Honestidade sobre quântica
**Mídia:** `imagens/post-no-custody.png`

```text
We will not sell you a quantum countdown.

Quantum risk is a design input, not a fake timer.

QSHIFT does not make Solana or Ethereum quantum-proof. Nothing at the app layer can.

What it does: adds an independent factor and a pre-set recovery route for assets inside its vaults.
```

---

### Dia 10 · Imagem: dois fatores
**Mídia:** `imagens/post-two-proofs.png`

```text
One leaked secret shouldn't be game over.

QSHIFT vaults need two proofs to withdraw: the owner wallet + a recovery secret that never leaves your device.

Drainer gets your hot wallet? It still doesn't have the second factor.
```

---

### Dia 11 · Conversa
**Mídia:** nenhuma

```text
Describe your current recovery plan in 3 words.

We'll start: "drawer, vibes, hope."
```

**Como agir:** responda às melhores respostas com humor e uma dica útil. Não poste link nas respostas, a menos que alguém pergunte.

---

### Dia 12 · Thread técnica (para devs e pessoas de segurança)
**Mídia no tweet 1:** nenhuma (ou um print de código, se quiser)

```text
The vault has an address before it exists.

A short thread for builders on how QSHIFT derives vaults on Solana and Ethereum. 🧵
```

```text
Solana: the vault is a PDA derived from the seeds vault + owner + salt under the official program.

Ethereum: CREATE2 from the official factory, the salt and init code that contains owner, recovery address and delay.
```

```text
Same inputs → same vault.

So the UI can show you the exact vault and recovery destination before you sign anything.

A predicted address is not a live vault, though. It only counts once the creation tx confirms.
```

```text
The secret never leaves the browser.

On-chain you only find a keccak commitment that binds the secret to this vault and its fixed recovery address.

The backend never sees the secret. It isn't in our database or our logs.
```

```text
The public registry only counts a vault after the backend reads the confirmed transaction and the on-chain account or contract state.

Unconfirmed or mismatched? Not counted.
```

**Tweet final opcional** (só depois de decidir sobre o GitHub; veja o item 6 da seção 9 da estratégia):
```text
The code is public. Read it, break it, tell us:
https://github.com/Noxen443/-QSHIFT
```

---

### Dia 13 · Ship log #1 (todo fim de semana)
**Mídia:** nenhuma

```text
Ship log #1

→ Q-Score now reads EIP-7702 delegated accounts as wallets, not contracts
→ API moved next to the production database
→ Security headers on every response
→ Clearer errors: RPC outage vs registry outage

Small, boring, real. That's the job.
```

> Todos os itens vêm de commits reais desta semana (326bdaa, 7fbb6ab, 92947e2, b7e6bc2). Nas próximas semanas, me peça o "ship log" e eu monto a partir do histórico do repositório.

---

### Dia 14 · Repostagem do teaser com novo gancho
**Mídia:** `videos/out/qshift-01-one-key-teaser.mp4`

```text
If your seed phrase leaked tonight, what happens to your bags tomorrow?

If the answer is "race the attacker", you don't have an exit plan. You have a head start problem.
```

**Resposta no próprio post:**
```text
QSHIFT: two proofs, a fixed exit, a timed way out.

Vaults pending deployment. Q-Score scanner live now:
https://qshift-flax.vercel.app
```

---

## Rotina diária de respostas (15–30 min)

Procure no X por: `lost seed phrase`, `wallet drained`, `hot wallet compromised`, `recover my wallet`, `seed phrase backup`.

- **Ajude de verdade primeiro:** revogar aprovações, mover o que sobrou, desconfiar de "suporte" por DM.
- **Nunca** responda a uma vítima com propaganda. Falar da QSHIFT só se perguntarem.
- Alerte sempre: quem oferece "recuperar fundos" por DM é golpista.

## Quadros disponíveis em `imagens/`

| Arquivo | Usado em | Também serve para |
|---|---|---|
| `post-access-cooked.png` | Dia 4 | Qualquer post sobre o problema |
| `post-zero-token-exit.png` | Dia 8 | Perguntas sobre o token |
| `post-no-custody.png` | Dia 9 | Resposta a "isso é custodial?" |
| `post-two-proofs.png` | Dia 10 | Explicar os dois fatores |
| `post-qscore-dead-address.png` | — | Repostar a demo como imagem |
| `post-one-key-hero.png` | — | Post de marca, chamada para o scanner |
| `banner-one-key.png` | Banner do perfil (1500×500) | — |
| `avatar-qshift.png` | Foto do perfil (400×400) | — |
| `logo-qshift.png` | Logo oficial limpa, fundo transparente (1566×1368) | Qualquer peça nova |
