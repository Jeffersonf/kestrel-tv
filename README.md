# kestrelTV

Player web e PWA de **TV ao Vivo** e **Futebol** projetado para uso em **TV** (controle remoto / teclado) e **Celular** (player fixo no topo e barra inferior).

## Funcionalidades

- **Modo TV (Cinema 58/42) + Mobile:**
  - **Ao Vivo:** Player principal (~58%) abrindo direto na **Globo SP** + grade 3×4 com os **12 principais canais** em cards com logos oficiais coloridas (`Globo SP`, `Globo TV Tem Sorocaba`, `SBT`, `Record`, `Band`, `RedeTV!`, `TV Cultura`, `GloboNews`, `CNN Brasil`, `Band News`, `SporTV`, `ESPN`) e botão **Ver todos** para busca e categorias.
  - **Futebol:** Todos os canais de esportes + **Agenda de Jogos ao vivo e futuros** (sem jogos encerrados) com indicação de onde vai passar, opção **+ Marcar jogo** vinculada a qualquer canal e 1 clique para sintonizar direto no player.
  - **Controle Remoto / Teclado:** `▲/▼` ou `PageUp/PageDown` para zapping, `0–9` para número do canal, setas direcionais na grade de cards, `F` para tela cheia, `M` para mudo, `G` para alternar cards/lista e `/` para buscar.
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
