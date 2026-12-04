# QSHIFT no X — Estratégia de marketing

*Versão 2 · 04/12/2026 · baseada no código do repositório e no site ao vivo (quantumshift.fast)*

---

## 1. Ponto de partida: o que está entregue

Todo o marketing fala disto, no presente:

| Entregue | O que é |
|---|---|
| Cofres de recuperação na **Solana** e no **Ethereum** | Dois fatores para sacar, endereço de recuperação fixo, saída com timelock |
| Scanner **Q-Score** | Lê qualquer endereço SOL ou ETH na mainnet, sem conectar carteira e sem assinatura |
| Monitoramento 24 h + **alertas por e-mail** | Alerta crítico quando alguém pede a recuperação de um cofre |
| **Guia de saída de emergência** | Sacar ou recuperar direto pelo contrato (Etherscan) ou por script na Solana, mesmo sem o site |
| Token **QSHIFT** (ERC-20 na Elysium) | Ativar o monitoramento de um cofre queima 1 QSHIFT. Sacar, recuperar e desligar o monitoramento custam 0 |
| Registro público de cofres confirmados e de queimas | Só conta o que foi confirmado on-chain |

### ⚠️ Antes do primeiro post: ligar tudo no site

Em 04/12, o endpoint `deploymentStatus` do site em produção (`quantumshift.fast`) ainda retorna tudo `false`: cofres, token, monitoramento e alertas por e-mail. O código novo já está no ar, mas faltam as variáveis de ambiente na Vercel: `VITE_EVM_FACTORY_ADDRESS`, `VITE_SOLANA_PROGRAM_ID`, `VITE_QSHIFT_TOKEN`, `CRON_SECRET`, `RESEND_API_KEY` e `ALERT_EMAIL_FROM`. Sem elas, quem clicar em "Lock in your exit" encontra a criação de cofre desligada. Para conferir, abra `https://www.quantumshift.fast/api/trpc/qshift.deploymentStatus` e veja se tudo está `true`.

### Q-Score como gancho

A nota é 0 sem cofre, 75 com um cofre QSHIFT confirmado e 100 com o monitoramento ligado (`server/qshiftRouter.ts`, linha 74). Nos posts: "Score 0 = no exit plan. Add a QSHIFT vault: 75. Turn on monitoring: 100."

---

## 2. Posicionamento

**Frase-mãe:** *One key is not an exit plan.* (já é o título do site; vamos repetir até virar marca)

**Em uma linha:** QSHIFT é o plano de saída independente para suas criptos: cofres não custodiais com dois fatores, endereço de recuperação fixo e saída com timelock, para Solana e Ethereum.

**Inimigo:** o ponto único de falha (uma seed, uma carteira quente, um dispositivo). Não atacamos concorrentes, atacamos o hábito.

**Diferenciais, em ordem de força:**
1. **A gente entrega.** "While the timeline talks, we ship." Tudo o que falamos já está construído, e o código é público.
2. **Sua saída nunca depende do token.** Saque, recuperação e desligar o monitoramento custam 0 QSHIFT.
3. **Nem nós podemos mudar o destino.** O endereço de recuperação é fixado na criação e não há nenhum override do suporte.
4. **Sem promessa quântica.** Risco quântico entra como critério de projeto, não como contagem regressiva. Isso nos separa dos projetos "quantum-proof" oportunistas.

---

## 3. Para quem falamos

| Público | O que sente | Mensagem que funciona |
|---|---|---|
| **Quem guarda SOL/ETH em carteira quente** (principal) | Medo difuso de perder tudo; já viu amigo ser drenado | "Your bags can be safe. Your access can still be cooked." |
| **Usuários preocupados com segurança** (hardware, multisig) | Desconfiam de tudo; querem detalhe técnico | Threads de arquitetura, código, limites declarados |
| **Devs e pesquisadores de segurança** | Credibilidade técnica; criticam promessas exageradas | PDA/CREATE2, commitment, "o que NÃO fazemos" |
| **Influenciadores de segurança cripto** | Buscam conteúdo útil para compartilhar | Educação neutra (5 formas de perder acesso) |

---

## 4. Voz

- **Inglês** em todos os posts (a mesma língua do site e do público principal). Uma versão em português pode vir depois, para a comunidade BR.
- **Direto, seco, com humor cripto** ("cooked", "bags", "pray") **e preciso tecnicamente**. Os dois juntos são o que o site já faz bem.
- **Frases curtas.** Uma ideia por linha. Muito espaço em branco.
- **Nunca alarmista.** Medo vende uma vez e queima a marca. Mostramos o problema e logo depois a rota de saída.
- Sem hashtags e sem cashtags ($SOL, $ETH) em excesso: no X atual elas não ajudam e soam a spam.

---

## 5. Regras do que pode e do que não pode ser dito

Estas regras protegem a marca e você. **Antes de publicar qualquer post, confira:**

**Nunca diga:**
- "em breve", "coming soon", "launch", "next", "pending", "not live", "design preview": tudo no presente;
- palavras que rotulam o público: degen(s), investor(s), whale(s), holder(s), trader(s). Fale direto com a pessoa ("you");
- que algo foi **auditado** (o próprio app avisa que os contratos não têm auditoria independente);
- "quantum-proof", "quantum-safe" (a palavra **quantum** em si deve aparecer em todo lugar, como marca: "Quantum Shift", quantumshift.fast, "Make the quantum shift", "Quantum-aware by design"), "100% seguro", "garantido", "impossível de hackear";
- qualquer coisa sobre **preço, compra, pré-venda, airdrop, listagem, retorno ou "pump"** do token. Fale só da **utilidade**: ativar o monitoramento queima 1 QSHIFT;
- o nome ou a carteira de **pessoas reais**. Nos exemplos, use o endereço de queima (`0x…dEaD`), carteiras suas ou endereços fictícios marcados como ilustrativos.

**Sempre:**
- diga "read-only, no wallet connection" ao chamar para o scanner;
- avise contra golpes: **ninguém da QSHIFT vai pedir seed por DM nem vender "presale"**, e o único endereço oficial do token é o que está no site (veja o post do dia 8).

---

## 6. Pilares de conteúdo e mistura

| Pilar | % | Exemplos |
|---|---|---|
| **1. O problema** (educação) | 35% | Formas de perder acesso, seed como ponto único de falha, enquetes |
| **2. Como funciona / construindo em público** | 30% | Threads de arquitetura, "ship log" semanal com commits reais, lista do que foi entregue |
| **3. Prova de produto** | 20% | Demos do Q-Score, vídeos, relatório JSON |
| **4. Conversa** | 15% | Enquetes, respostas, comentários sobre notícias de segurança |

---

## 7. Cadência

- **1 post principal por dia** (14:00 UTC = 11:00 em Brasília: pega a manhã dos EUA e a tarde da Europa).
- **1 resposta ou complemento** no próprio post, à noite (18:00–20:00 UTC).
- **2 vídeos por semana**, 1 thread longa por semana e 1 "Ship log" por semana (sexta ou sábado).
- **15–30 min por dia de respostas** em conversas sobre carteira drenada, seed perdida ou recuperação. **Regra ética:** ajudar primeiro. Link do produto só se a pessoa perguntar. Nunca responder a vítima com propaganda.

O calendário completo, com os textos prontos, está em [`POSTS-14-DIAS.md`](POSTS-14-DIAS.md).

---

## 8. Material pronto

| Arquivo | Uso |
|---|---|
| `videos/out/qshift-01-one-key-teaser.mp4` | 27 s · teaser de marca · post fixado (dia 1) e reposts |
| `videos/out/qshift-02-how-it-works.mp4` | 39 s · explicador em 4 passos (dia 5) |
| `videos/out/qshift-03-qscore-live-demo.mp4` | 25 s · demonstração real do scanner no site ao vivo (dia 3) |
| `videos/out/qshift-08-token-live.mp4` | 40 s · **lançamento do token**, para o dia em que o contrato for publicado (checklist e textos em `POSTS-TOKEN.md`) |
| `videos/out/qshift-09-cinematic.mp4` | 42 s · 16:9 · **cinematográfico**: cofre 3D, cartões em serifa, "The quantum shift is here." com efeitos sonoros (textos em `POSTS-BULLISH.md`) |
| `videos/out/qshift-07-meet-quantum-shift.mp4` | 33 s · **vídeo de apresentação**, primeiro post e post fixado (textos em `POSTS-BULLISH.md`) |
| `videos/out/qshift-04-ride-the-whole-run.mp4` | 18 s · série de alta: "Make the quantum shift." (dia 15, ou post fixado) |
| `videos/out/qshift-05-trade-fast-hold-strong.mp4` | 17 s · série de alta: "Trade fast. Hold strong." (dia 17) |
| `videos/out/qshift-06-we-ship.mp4` | 18 s · série de alta: "It's built. It's yours." (dia 19) |
| `imagens/*.png` | Quadros 1080×1080 para posts com imagem |

Especificações: MP4 H.264, 1080×1080 (1:1, ocupa bem o feed no celular), 30 fps, trilha de áudio silenciosa (o vídeo 09 é 1920×1080, 24 fps, com efeitos sonoros). Todo o texto está na tela, porque o X toca vídeos sem som. Se quiser música, adicione no CapCut com uma faixa licenciada.

Os vídeos são gerados por código (`videos/*.html` + `videos/render.cjs`). Para mudar um texto, edite o HTML e renderize de novo (veja o `README.md`).

---

## 9. O que eu preciso de você (bloqueios)

1. **Postar.** Daqui não consigo publicar no X: não existe conector do X nesta sessão. Você publica, ou agenda pelo agendador nativo do X, Typefully ou Buffer. Se quiser automatizar depois, dá para usar a API do X com uma chave sua.
2. **@ do X.** Qual é o perfil? Abaixo vai a sugestão de bio.
3. **Domínio próprio.** Resolvido: `quantumshift.fast` está no ar, e todos os vídeos, imagens e posts já usam esse endereço.
4. **Medição.** O site não tem analytics. Sugiro Vercel Analytics ou Plausible e links com `?utm_source=x&utm_campaign=<post>`, para sabermos qual post traz visitas e scans.
5. **Identidade visual dividida.** A home é verde-limão sobre preto, e o console (`/app`) e o favicon são verde-água sobre azul-marinho. Além disso, o site ainda usa o símbolo provisório (um quadrado com losango), não a logo oficial. Os vídeos e imagens já usam a logo oficial (`imagens/logo-qshift.png`). Vale levar a logo para o site e o favicon e unificar as cores. O verde da logo (`#9EF43A`) é um pouco mais vivo que o verde do site (`#8ED462`).
6. **GitHub como prova.** Linkar o código é um ótimo sinal de confiança (post do dia 12), mas antes: 3 commits públicos saíram com seu e-mail pessoal, e o nome do repositório começa com hífen (`-QSHIFT`). Decida se quer linkar.
7. **Anúncios pagos** de cripto no X exigem aprovação prévia do X. Por enquanto o plano é 100% orgânico.

### Bio sugerida (até 160 caracteres)

> Quantum Shift. One key is not an exit plan. Non-custodial recovery vaults for Solana + Ethereum. Two keys to open. One exit you choose.

**Nome:** `QSHIFT/ Quantum Shift` · **Link:** quantumshift.fast · **Foto:** `imagens/avatar-qshift.png` (logo oficial, centralizada para o recorte redondo) · **Banner:** `imagens/banner-one-key.png` (1500×500, com a logo).

---

## 10. Como medir (revisão semanal)

| Métrica | Onde | Meta das 2 primeiras semanas |
|---|---|---|
| Impressões e engajamento | X Analytics | Descobrir qual pilar rende mais (sem meta absoluta) |
| Visitas ao perfil → seguidores | X Analytics | Conversão > 5% |
| Cliques no link | X Analytics + UTM | Saber qual post leva ao site |
| Scans feitos | Logs da API (`scanWallet`) | Estabelecer a base |
| Respostas e citações | Manual | Pelo menos 3 conversas reais por dia |

No fim da semana 2, refazemos o plano com os números.
