# kestrelTV

Player web e PWA de **TV ao Vivo** projetado para uso em **TV** (controle remoto / teclado) e **Celular** (player fixo no topo e barra inferior).

## Funcionalidades

- **Modo TV (Cinema 58/42) + Mobile:**
  - **TV / Desktop:** Player principal ao vivo (~58%) abrindo direto na **Globo SP** + grade 3×4 com os **12 principais canais** em cards com logos oficiais coloridas (`Globo SP`, `Globo TV Tem Sorocaba`, `SBT`, `Record`, `Band`, `RedeTV!`, `TV Cultura`, `GloboNews`, `CNN Brasil`, `Band News`, `SporTV`, `ESPN`) e botão **Ver todos** para busca e categorias.
  - **Controle Remoto / Teclado:** `▲/▼` ou `PageUp/PageDown` para zapping, `0–9` para número do canal, setas direcionais na grade de cards, `F` para tela cheia, `M` para mudo, `G` para alternar cards/lista e `/` para buscar.
  - **Mobile / PWA:** Player fixo no topo enquanto você rola os canais e barra inferior com abas **Ao Vivo**, **Favoritos**, **Privado** e **Ajustes**.
- **Player Resiliente Anti-Travamento:**
  - Buffer ampliado no `hls.js`, watchdog contínuo contra congelamento, recuperação automática de mídia, retry com backoff, troca automática de fonte e reconexão automática.
- **Área Privada com Senha:**
  - Protegida por PIN (hash SHA-256, sessão temporária, botão **Trancar** e troca de PIN por dispositivo), com listas externas HTTPS (`.m3u`, `.m3u8`, `.m3u8.gz`, `.txt`), gerenciamento/remoção de fontes, canais `+18` e catálogo VOD integrado (`filmes-saimo.pages.dev`).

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
