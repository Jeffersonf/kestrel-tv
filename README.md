# kestrelTV

Player web e PWA de **TV ao Vivo** e **Futebol** projetado para uso em **TV** (controle remoto / teclado) e **Celular** (player fixo no topo e barra inferior).

## Funcionalidades

- **TV, computador e celular deitado:** abas grandes em cima (TV, Jogos, Ajustes), lista de canais à esquerda com logo, número e programa no ar, vídeo grande à direita.
- **Celular:** vídeo de ponta a ponta no topo, categorias em faixa, lista de canais e barra flutuante embaixo.
- **Jogos:** partidas ao vivo e dos próximos dias em linhas largas, com o canal de cada uma, e jogos marcados à mão.
- **Controle remoto e teclado:**
  - Setas andam entre abas, lista e botões. Na lista, `◄` abre as categorias.
  - `OK` sintoniza; `OK` de novo no mesmo canal abre em tela cheia.
  - Em tela cheia: `▲/▼` trocam de canal, `OK` ou `◄` abre a lista por cima do vídeo e `►` vai para os botões.
  - `0–9` número do canal, `PageUp/PageDown` troca de canal, `F` tela cheia, `M` mudo, `G` ou `/` busca.
- **Fontes Unificadas e Verificadas (HTTPS + CORS, sem +18):**
  - Unifica automaticamente **Saimo**, **iptv-org BR**, **Pluto TV BR**, **FreeLiveSports**, **iptv-com BR** e **Free-TV BR**, mesclando fontes de backup HTTPS para cada canal (descartando streams HTTP, offline ou `+18`).
- **Player Resiliente Anti-Travamento:**
  - Buffer ampliado no `hls.js`, watchdog contínuo contra congelamento, recuperação automática de mídia, retry com backoff, troca automática de fonte e reconexão automática.

## Desenvolvimento Local

```bash
npm install
npm run dev
```

## Verificação e Build

```bash
npm test
npm run lint
npm run build
```
