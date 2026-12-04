# Marketing QSHIFT — X

| O quê | Onde |
|---|---|
| Estratégia (posicionamento, regras, cadência, bloqueios) | [`ESTRATEGIA-X.md`](ESTRATEGIA-X.md) |
| 14 dias de posts prontos para copiar | [`POSTS-14-DIAS.md`](POSTS-14-DIAS.md) |
| Série de alta (semana 3) | [`POSTS-BULLISH.md`](POSTS-BULLISH.md) |
| Lançamento do token (checklist + posts) | [`POSTS-TOKEN.md`](POSTS-TOKEN.md) |
| Vídeos finais (MP4 H.264; 1080×1080, o 09 em 1920×1080) | `videos/out/` |
| Imagens para posts, banner e avatar | `imagens/` |

## Vídeos

| Arquivo | Duração | Conteúdo |
|---|---|---|
| `qshift-01-one-key-teaser.mp4` | 27,5 s | O problema → 3 regras da QSHIFT → 0 token para sair → chamada para o scanner |
| `qshift-02-how-it-works.mp4` | 39 s | Os 4 passos: segredo local, endereço previsto, saque com 2 fatores, recuperação com timelock |
| `qshift-03-qscore-live-demo.mp4` | 25 s | Scan real no site ao vivo do endereço de queima `0x…dEaD` (12.642 ETH, nota 0) |
| `qshift-08-token-live.mp4` | 40 s | **Lançamento do token:** "QSHIFT is live." → as 5 funções do token → contrato oficial |
| `qshift-09-cinematic.mp4` | 42 s | **Cinematográfico (16:9, 1920×1080, com efeitos sonoros):** cofre 3D e cartões em serifa → "Not anymore." → "The quantum shift is here." |
| `qshift-07-meet-quantum-shift.mp4` | 33 s | **Apresentação (post fixado):** 3·2·1 → "Quantum Shift/" → 6 motivos → "This is the quantum shift." |
| `qshift-04-ride-the-whole-run.mp4` | 18 s | Temporada de alta → 2 chaves, 1 saída, 0 tokens → "Make the quantum shift." → "Your exit is ready." |
| `qshift-05-trade-fast-hold-strong.mp4` | 17 s | "Trade fast. Hold strong." Carteira quente para operar, cofre para guardar |
| `qshift-06-we-ship.mp4` | 18 s | Tudo o que foi entregue → "It's built. It's yours." |

### Editar e renderizar de novo

Cada vídeo é uma página HTML (`videos/0X-*.html`) em que cada quadro é calculado a partir do tempo. Para mudar um texto, edite o HTML e rode:

```bash
cd marketing/videos
node render.cjs 01-teaser.html out/qshift-01-one-key-teaser.mp4
```

Para conferir quadros sem renderizar tudo:

```bash
node render.cjs 01-teaser.html /tmp/check --stills=5,12,25
```

O vídeo 9 é em 3D (Three.js) e precisa de WebGL. Use `--gl` e o tamanho 16:9:

```bash
node render.cjs 09-cinematic.html out/qshift-09-cinematic.mp4 --w=1920 --h=1080 --fps=24 --gl
```

A cena fica em `videos/cinematic/scene.js`. Depois de mudar a cena, gere o pacote de novo com `videos/cinematic/build.sh` (os comandos de instalação do `three` e do `esbuild` estão no topo do arquivo). Os textos dos cartões ficam no próprio `09-cinematic.html`, sem precisar desse passo.

O render sai sem som. Os efeitos sonoros do vídeo 9 são sintetizados por `videos/sfx/09-cinematic-sfx.py` (Python com numpy e scipy; nada de amostras de áudio de terceiros). Para gerar o som e colocar no vídeo:

```bash
cd marketing/videos
node render.cjs 09-cinematic.html /tmp/09-silent.mp4 --w=1920 --h=1080 --fps=24 --gl
python3 sfx/09-cinematic-sfx.py /tmp/sfx09.wav
ffmpeg -y -i /tmp/09-silent.mp4 -i /tmp/sfx09.wav -map 0:v -map 1:a -c:v copy -af "volume=3dB,alimiter=limit=0.7:attack=2:release=90:level=disabled" -c:a aac -b:a 192k -movflags +faststart -shortest out/qshift-09-cinematic.mp4
```

Os tempos dos sons seguem a tabela `TL` do `09-cinematic.html`. Se mudar um corte ali, mude o mesmo tempo no script de som.

Requisitos: Node 22, Playwright com Chromium e ffmpeg. As fontes da marca (Roboto Condensed e JetBrains Mono; no vídeo 9 também a Newsreader; todas com licença OFL) e a logo oficial (`logo-qshift.png`, limpa e com fundo transparente) estão em `videos/assets/`.

O vídeo 3 usa capturas reais do site. Para atualizar depois de mudanças na página `/app/security`:

```bash
node videos/capture/capture-qscore.cjs
```

Isso grava `videos/capture/frames/`; depois renderize o `03-qscore-demo.html`. Se o layout da página mudar, confira as caixas em `frames/boxes.json` contra as coordenadas em `B` no HTML.
