# QSHIFT no X — Estratégia de marketing

*Versão 1 · 04/12/2026 · baseada no código do repositório e no site ao vivo (qshift-flax.vercel.app)*

---

## 1. Ponto de partida: o que é verdade hoje

Todo o marketing parte desta tabela. Nenhum post pode prometer o que está na coluna da direita como se já existisse.

| No ar agora (pode divulgar como "live") | Ainda não existe (só como "pending" / design) |
|---|---|
| Scanner **Q-Score**: leitura de qualquer endereço Solana ou Ethereum na mainnet, sem conectar carteira e sem assinatura | Cofres no Ethereum (factory não implantada) |
| Relatório do scan em JSON | Cofres na Solana (programa não implantado) |
| Registro público de cofres confirmados e de queimas | Token QSHIFT (mint não criado) |
| Site e arquitetura explicada | Monitoramento por queima de token |
| Código público no GitHub | Auditoria / revisão de segurança independente |

Verificado em 04/12: `deploymentStatus` retorna tudo `false`, com 0 cofres e 0 QSHIFT queimados.

### ⚠️ Problema que afeta a divulgação: toda carteira tira 0 no Q-Score

A nota só sobe quando a carteira tem um cofre QSHIFT confirmado (`server/qshiftRouter.ts`, linha 74: `confirmedVaults > 0 ? 75 + … : 0`). Como ainda não existem cofres, **100% das carteiras tiram 0/100**.

Se a chamada principal for "descubra sua nota", todo mundo recebe 0, e o público cripto do X logo enxerga aí uma tática de medo. Como contornei isso no material:

- Os posts tratam o scanner como **prova de que o produto é real** ("leitura de verdade na mainnet, sem assinatura"), não como "sua nota".
- O vídeo de demonstração e o post dele trazem uma **nota honesta**: "todo mundo tira 0 hoje, porque os cofres ainda não estão no ar".
- **Recomendação de produto** (fora do marketing, mas importante): fazer a nota variar antes do lançamento. Sinais que o próprio scanner já lê ou poderia ler: tipo de conta (EOA, contrato, delegação EIP-7702), atividade pública, idade da conta e, no Ethereum, aprovações de tokens em aberto. Outra opção é trocar o número por um status ("Sem plano de saída / Parcial / Configurado").

---

## 2. Posicionamento

**Frase-mãe:** *One key is not an exit plan.* (já é o título do site; vamos repetir até virar marca)

**Em uma linha:** QSHIFT é o plano de saída independente para suas criptos: cofres não custodiais com dois fatores, endereço de recuperação fixo e saída com timelock, para Solana e Ethereum.

**Inimigo:** o ponto único de falha (uma seed, uma carteira quente, um dispositivo). Não atacamos concorrentes, atacamos o hábito.

**Diferenciais, em ordem de força:**
1. **Honestidade radical.** "Live means live. Pending means pending." Quase nenhum projeto cripto fala assim, e no X a honestidade vira conteúdo.
2. **Sua saída nunca depende do token.** Saque, recuperação e desligar o monitoramento custam 0 QSHIFT.
3. **Nem nós podemos mudar o destino.** O endereço de recuperação é fixado na criação e não há nenhum override do suporte.
4. **Sem promessa quântica.** Risco quântico entra como critério de projeto, não como contagem regressiva. Isso nos separa dos projetos "quantum-proof" oportunistas.

---

## 3. Para quem falamos

| Público | O que sente | Mensagem que funciona |
|---|---|---|
| **Holders de SOL/ETH com carteira quente** (principal) | Medo difuso de perder tudo; já viu amigo ser drenado | "Your bags can be safe. Your access can still be cooked." |
| **Usuários preocupados com segurança** (hardware, multisig) | Desconfiam de tudo; querem detalhe técnico | Threads de arquitetura, código, limites declarados |
| **Devs e pesquisadores de segurança** | Credibilidade técnica; criticam promessas exageradas | PDA/CREATE2, commitment, "o que NÃO fazemos" |
| **Influenciadores de segurança cripto** | Buscam conteúdo útil para compartilhar | Educação neutra (5 formas de perder acesso) |

---

## 4. Voz

- **Inglês** em todos os posts (a mesma língua do site e do público principal). Uma versão em português pode vir depois, para a comunidade BR.
- **Direto, seco, com humor degen** ("cooked", "bags", "pray") **e preciso tecnicamente**. Os dois juntos são o que o site já faz bem.
- **Frases curtas.** Uma ideia por linha. Muito espaço em branco.
- **Nunca alarmista.** Medo vende uma vez e queima a marca. Mostramos o problema e logo depois a rota de saída.
- Sem hashtags e sem cashtags ($SOL, $ETH) em excesso: no X atual elas não ajudam e soam a spam.

---

## 5. Regras do que pode e do que não pode ser dito

Estas regras protegem a marca e você. **Antes de publicar qualquer post, confira:**

**Nunca diga:**
- que os cofres estão no ar, que "funcionam", ou "crie seu cofre agora";
- que algo foi **auditado** (ainda não foi);
- "quantum-proof", "quantum-safe", "100% seguro", "garantido", "impossível de hackear";
- qualquer coisa sobre **preço, compra, pré-venda, airdrop, listagem, retorno ou "pump"** do token. O token nem existe ainda. Fale só da **utilidade como desenhada**;
- o nome ou a carteira de **pessoas reais**. Nos exemplos, use o endereço de queima (`0x…dEaD`), carteiras suas ou endereços fictícios marcados como ilustrativos.

**Sempre:**
- marque como *design preview*, *pending* ou *coming* tudo o que não está no ar;
- diga "read-only, no wallet connection" ao chamar para o scanner;
- avise contra golpes: **ninguém da QSHIFT vai pedir seed por DM nem vender "presale"** (veja o post do dia 8).

**Compromisso público que os posts assumem** (e que o próprio site já diz): *nenhum fundo real antes de uma revisão de segurança*. Só publique isso se pretende cumprir.

---

## 6. Pilares de conteúdo e mistura

| Pilar | % | Exemplos |
|---|---|---|
| **1. O problema** (educação) | 35% | Formas de perder acesso, seed como ponto único de falha, enquetes |
| **2. Como funciona / construindo em público** | 30% | Threads de arquitetura, "ship log" semanal com commits reais, status live/pending |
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
| `imagens/*.png` | Quadros 1080×1080 para posts com imagem |

Especificações: MP4 H.264, 1080×1080 (1:1, ocupa bem o feed no celular), 30 fps, trilha de áudio silenciosa. Todo o texto está na tela, porque o X toca vídeos sem som. Se quiser música, adicione no CapCut com uma faixa licenciada.

Os vídeos são gerados por código (`videos/*.html` + `videos/render.cjs`). Para mudar um texto, edite o HTML e renderize de novo (veja o `README.md`).

---

## 9. O que eu preciso de você (bloqueios)

1. **Postar.** Daqui não consigo publicar no X: não existe conector do X nesta sessão. Você publica, ou agenda pelo agendador nativo do X, Typefully ou Buffer. Se quiser automatizar depois, dá para usar a API do X com uma chave sua.
2. **@ do X.** Qual é o perfil? Abaixo vai a sugestão de bio.
3. **Domínio próprio.** `qshift-flax.vercel.app` parece provisório, e em produto de segurança isso pesa na confiança. Um domínio próprio (ex.: `qshift.xyz` ou `.app`) antes de começar a divulgar vale muito.
4. **Medição.** O site não tem analytics. Sugiro Vercel Analytics ou Plausible e links com `?utm_source=x&utm_campaign=<post>`, para sabermos qual post traz visitas e scans.
5. **Identidade visual dividida.** A home é verde-limão sobre preto, e o console (`/app`) e o favicon são verde-água sobre azul-marinho. Além disso, o site ainda usa o símbolo provisório (um quadrado com losango), não a logo oficial. Os vídeos e imagens já usam a logo oficial (`imagens/logo-qshift.png`). Vale levar a logo para o site e o favicon e unificar as cores. O verde da logo (`#9EF43A`) é um pouco mais vivo que o verde do site (`#8ED462`).
6. **GitHub como prova.** Linkar o código é um ótimo sinal de confiança (post do dia 12), mas antes: 3 commits públicos saíram com seu e-mail pessoal, e o nome do repositório começa com hífen (`-QSHIFT`). Decida se quer linkar.
7. **Anúncios pagos** de cripto no X exigem aprovação prévia do X. Por enquanto o plano é 100% orgânico.

### Bio sugerida (até 160 caracteres)

> One key is not an exit plan. Non-custodial recovery vaults for Solana + Ethereum. Free Q-Score scanner live now. Vaults: pending.

**Nome:** `QSHIFT/` · **Link:** o site · **Foto:** `imagens/avatar-qshift.png` (logo oficial, centralizada para o recorte redondo) · **Banner:** `imagens/banner-one-key.png` (1500×500, com a logo).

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
