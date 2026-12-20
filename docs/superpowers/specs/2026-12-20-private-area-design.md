# Área Privada com Senha e Hub de Fontes — Especificação de Design (`kestrel-tv`)

**Data:** 2026-12-20  
**Projeto:** `kestrel-tv` (`C:\Users\jeffe\.gemini\antigravity\scratch\kestrel-tv`)  
**Status:** Aguardando revisão do usuário

---

## 1. Objetivo e Escopo

Adicionar ao `kestrelTV` uma **Área Privada protegida por senha (PIN padrão `3202`)**, totalmente isolada da aba **Ao Vivo** pública, contendo:

1. **Gate de Autenticação Local:** Nova aba **Privado** (com ícone de cadeado) na navegação desktop/TV e mobile, protegida por PIN com validação via SHA-256, sessão temporária (`sessionStorage`), botão **Trancar** e opção de alterar/restaurar PIN no dispositivo.
2. **Hub de Fontes Organizado em 3 Seções:**
   - **Sites:** `https://autom3u.com/` e `https://doubo.tv/en/`
   - **GitHub:** `Free-TV/IPTV`, `xKzin/IPTV-Brazuka`, `stream-net-lab/canais-m3u`, `notfakelucas/Iptv-Brasil-2026`, perfil `Llorchico` (com suas listas principais), `Ramys/Iptv-Brasil-2026`, `iptv-com/iptv` e `iptv-org/iptv`
   - **Saimo:** `https://github.com/SaimoTV/saimo-downloads`, `https://canais-saimo.pages.dev/` e `https://filmes-saimo.pages.dev/`
3. **Reprodução Integrada e Isolada:**
   - Reprodutor de playlists privado com suporte a `.m3u`, `.m3u8`, `.txt` (formato Saimo) e `.m3u8.gz` (descompressão nativa `gzip`), liberando conteúdo `+18` e streams HTTP **somente dentro da área privada**.
   - Navegador/reprodutor VOD integrado para o catálogo **`filmes-saimo.pages.dev`** (Novidades, Busca, Filmes A–Z e Séries A–Z com seleção de temporadas/episódios).
   - Campo rápido para testar qualquer URL de playlist avulsa dentro da sessão privada.

**Fora de escopo:**
- Backend de autenticação ou sincronização de PIN entre dispositivos (o app é 100% frontend/PWA estático).
- Alteração no comportamento da aba **Ao Vivo** principal (que continua sem `+18` e usando o catálogo configurado em **Ajustes**).

---

## 2. Arquitetura e Componentes

### 2.1 Estrutura de Arquivos

Novos arquivos:
- `src/services/privateAuthService.ts` — Hash SHA-256 (Web Crypto com fallback puro em JS), verificação de PIN (`3202` padrão), alteração/reset de PIN em `localStorage`, controle de sessão em `sessionStorage`, cooldown após tentativas inválidas.
- `src/services/privateSourcesRegistry.ts` — Registro tipado e declarativo das 3 seções (**Sites**, **GitHub**, **Saimo**) com todas as URLs oficiais e playlists curadas.
- `src/services/privateCatalogService.ts` — Carregamento, descompressão `.gz`, parsing M3U/TXT sem bloqueio de `+18`, detecção de streams que exigem proxy HTTP→HTTPS e cache em memória por URL (isolado do `catalogService.ts`).
- `src/services/saimoVodService.ts` — Cliente e parser do catálogo `filmes-saimo.pages.dev` (`indice.txt`, `novidades.json`, `busca.txt`, `filmes-{letra}.txt`, `series-{letra}.txt`, `series-{letra}-{chunk}.txt`).
- `src/components/private/PrivateLockScreen.tsx` — Tela de PIN responsiva para TV (controle remoto/teclado) e celular (teclado numérico em tela).
- `src/components/private/PrivateAreaView.tsx` — Orquestrador da área privada: renderiza `PrivateLockScreen` quando trancada; quando destravada, alterna entre `hub`, `playlist` (`PrivatePlaylistPlayer`), `saimo-vod` (`SaimoVodView`) e modal/painel de alteração de PIN.
- `src/components/private/PrivatePlaylistPlayer.tsx` — Reprodutor e guia de canais isolado para a playlist privada selecionada (reaproveitando `VideoPlayer` e `ChannelRow`).
- `src/components/private/SaimoVodView.tsx` — Catálogo VOD integrado do `filmes-saimo.pages.dev` (Novidades, Busca, Filmes A–Z, Séries A–Z + episódios + player `VideoPlayer` com `isLive={false}`).

Arquivos modificados:
- `src/components/layout/NavigationShell.tsx` — Adiciona a aba `'private'` (`Privado`) com ícone `Lock` / `LockOpen` (recebe prop `isPrivateUnlocked?: boolean`) e ajusta a barra inferior mobile para `grid-cols-4`.
- `src/App.tsx` — Integra a aba `'private'` renderizando `PrivateAreaView` e sincroniza estado `isPrivateUnlocked` para o ícone na barra.
- `src/components/player/VideoPlayer.tsx` — Ajuste pontual na detecção de HLS vs vídeo direto (`const isDirectVideo = /\.(mp4|mkv|webm|mov)(\?|$)/i.test(streamUrl)`) para evitar forçar `hls.js` em streams VOD `.mp4`/`.mkv` vindos de playlists M3U ou do Saimo VOD.
- `package.json` — Adiciona `vitest` em `devDependencies` e script `"test": "vitest run"`.

### 2.2 Autenticação e Sessão (`privateAuthService.ts`)

- **PIN padrão:** `3202`.
  - Armazenado no código apenas como constante de hash SHA-256 (`DEFAULT_PIN_HASH = sha256('kestrel-tv:private:3202')` com salt de domínio fixo).
  - Função `hashPin(pin: string): Promise<string>` usa `crypto.subtle.digest('SHA-256', ...)` quando `crypto.subtle` está disponível e recorre a uma implementação síncrona pura de SHA-256 em TypeScript caso o app seja aberto em contexto HTTP não-seguro (ex.: IP de rede local na Smart TV).
- **Chaves de armazenamento:**
  - `localStorage['kestrel_private_pin_hash_v1']` — hash customizado caso o usuário altere o PIN no dispositivo.
  - `sessionStorage['kestrel_private_unlocked_v1']` — `'1'` enquanto a sessão estiver destravada (expira automaticamente ao fechar a aba/app).
- **Segurança contra tentativas rápidas:**
  - 5 tentativas consecutivas incorretas ativam bloqueio temporário de 5 segundos em memória (exibindo contagem regressiva na tela de PIN).
- **Operações exportadas:**
  - `verifyPin(pin: string): Promise<boolean>`
  - `isUnlocked(): boolean`
  - `unlockSession(): void`
  - `lockSession(): void`
  - `hasCustomPin(): boolean`
  - `changePin(currentPin: string, newPin: string): Promise<{ ok: boolean; error?: string }>` (valida PIN de 4 a 8 dígitos numéricos)
  - `resetPinToDefault(currentPin: string): Promise<{ ok: boolean; error?: string }>`

---

## 3. Registro de Fontes (`privateSourcesRegistry.ts`)

Organizado em 3 grupos exatos, espelhando o pedido do usuário:

### 3.1 Sites (`section: 'sites'`)
| Nome | URL | Ação |
| --- | --- | --- |
| AutoM3U | `https://autom3u.com/` | Abrir em nova aba (construtor/monitor M3U) |
| Doubo TV | `https://doubo.tv/en/` | Abrir em nova aba (player IPTV multiplataforma) |

### 3.2 GitHub (`section: 'github'`)
Cada entrada exibe o link direto para o repositório/perfil no GitHub **e** chips clicáveis para carregar suas playlists no player interno:

1. **Free-TV / IPTV** (`https://github.com/Free-TV/IPTV`)
   - Brasil: `https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_brazil.m3u8`
   - Global: `https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8`
2. **xKzin / IPTV-Brazuka** (`https://github.com/xKzin/IPTV-Brazuka`)
   - IPTV Brazuka: `https://raw.githubusercontent.com/xKzin/IPTV-Brazuka/main/IPTV-Brazuka.m3u`
   - Filmes e Séries: `https://raw.githubusercontent.com/xKzin/IPTV-Brazuka/main/Filmes%20e%20S%C3%A9ries.m3u` (`isVod: true`)
3. **stream-net-lab / canais-m3u** (`https://github.com/stream-net-lab/canais-m3u`)
   - Catálogo (TXT): `https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/catalogo.txt`
   - Ao Vivo: `https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/aovivo.m3u`
   - Canais: `https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/canais.m3u`
   - Completa: `https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/completa.m3u`
   - Filmes: `https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/filmes.m3u` (`isVod: true`)
   - VOD: `https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/vod.m3u` (`isVod: true`)
   - Adultos (+18): `https://raw.githubusercontent.com/stream-net-lab/canais-m3u/main/adultos.m3u` (`isAdult: true`)
4. **notfakelucas / Iptv-Brasil-2026** (`https://github.com/notfakelucas/Iptv-Brasil-2026`) — arquivos `.m3u8.gz` descomprimidos no navegador:
   - Canais: `https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/Canais.m3u8.gz`
   - Canais BR01: `https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/CanaisBR01.m3u8.gz`
   - Canais BR02: `https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/CanaisBR02.m3u8.gz`
   - Canais BR03: `https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/CanaisBR03.m3u8.gz`
   - Canais BR04: `https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/CanaisBR04.m3u8.gz`
   - Canais IPTV: `https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/CanaisIPTV.m3u8.gz`
   - Filmes e Séries: `https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/Filmes-Series.m3u8.gz` (`isVod: true`)
   - MobTV Extra: `https://raw.githubusercontent.com/notfakelucas/Iptv-Brasil-2026/main/MobTV-Extra.m3u8.gz`
5. **Llorchico (Coleção de Repositórios)** (`https://github.com/Llorchico`)
   - Pluto TV BR: `https://raw.githubusercontent.com/Llorchico/Pluto/main/pluto_br.m3u`
   - Pluto TV All: `https://raw.githubusercontent.com/Llorchico/Pluto/main/pluto_all.m3u`
   - Samsung TV All: `https://raw.githubusercontent.com/Llorchico/Samsung/main/samsung_all.m3u`
   - Plex All: `https://raw.githubusercontent.com/Llorchico/Plex/main/plex_all.m3u`
   - LG Channels All: `https://raw.githubusercontent.com/Llorchico/LG/main/lg_all.m3u`
   - Distro TV All: `https://raw.githubusercontent.com/Llorchico/Distro/main/distro_all.m3u`
   - FreeLiveSports: `https://raw.githubusercontent.com/Llorchico/FreeLiveSports/main/freelivesports.m3u`
   - Iptv-github (AR): `https://raw.githubusercontent.com/Llorchico/Iptv-github/main/argentina.m3u`
   - Iptv-github (ES): `https://raw.githubusercontent.com/Llorchico/Iptv-github/main/espa%C3%B1a.m3u`
   - Iptv-github (US): `https://raw.githubusercontent.com/Llorchico/Iptv-github/main/estados_unidos.m3u`
6. **Ramys / Iptv-Brasil-2026** (`https://github.com/Ramys/Iptv-Brasil-2026`)
   - Canais: `https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/Canais.m3u8`
   - Canais BR01: `https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/CanaisBR01.m3u8`
   - Canais BR02: `https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/CanaisBR02.m3u8`
   - Canais BR03: `https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/CanaisBR03.m3u8`
   - Canais BR04: `https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/CanaisBR04.m3u8`
   - Filmes e Séries: `https://raw.githubusercontent.com/Ramys/Iptv-Brasil-2026/master/Filmes-Series.m3u8` (`isVod: true`)
7. **iptv-com / iptv** (`https://github.com/iptv-com/iptv`)
   - Brasil: `https://raw.githubusercontent.com/iptv-com/iptv/main/lists/brazil.m3u`
   - World: `https://raw.githubusercontent.com/iptv-com/iptv/main/lists/world.m3u`
8. **iptv-org / iptv** (`https://github.com/iptv-org/iptv`)
   - Brasil: `https://raw.githubusercontent.com/iptv-org/iptv/master/streams/br.m3u`
   - Index Global: `https://iptv-org.github.io/iptv/index.m3u`

*Input rápido no topo da seção GitHub:* campo para colar qualquer URL `.m3u`, `.m3u8`, `.m3u8.gz` ou `.txt` e abrir direto no `PrivatePlaylistPlayer` (sem alterar as configurações públicas).

### 3.3 Saimo (`section: 'saimo'`)
1. **Saimo Downloads** (`https://github.com/SaimoTV/saimo-downloads`) — links para o repositório e para `https://github.com/SaimoTV/saimo-downloads/releases`.
2. **Canais Saimo** (`https://canais-saimo.pages.dev/`) — botão para abrir `https://canais-saimo.pages.dev/catalogo.txt` no player privado (com todas as categorias, incluindo `+18` se presentes no catálogo) + botão para abrir o link original.
3. **Filmes Saimo** (`https://filmes-saimo.pages.dev/`) — botão principal **"Abrir Catálogo VOD (Filmes & Séries)"** abrindo `SaimoVodView` integrado + link original.

---

## 4. Fluxo de Dados, Parsing e Tratamento de Erros

### 4.1 `privateCatalogService.ts`
- **Carregamento com descompressão GZIP:**
  - `fetchPlaylistText(url: string, signal?: AbortSignal)`: realiza `fetch` com timeout de 12s (usando `proxyService.wrapStreamUrl` como fallback se o usuário tiver proxy configurado em Ajustes e o fetch direto falhar por CORS).
  - Se a URL terminar em `.gz` ou os primeiros dois bytes da resposta forem `0x1f 0x8b` (magic number GZIP), descomprime via `new Response(stream.pipeThrough(new DecompressionStream('gzip'))).text()`. Caso `DecompressionStream` não exista no navegador, retorna erro descritivo orientando atualização do navegador.
- **Parsing unificado (`parsePrivatePlaylist(text: string)`):**
  - Detecta `#EXTM3U` vs formato `canal:`/`fonte:` do Saimo.
  - **Não** aplica filtro `+18` (`isAdultText` não bloqueia na área privada).
  - Mantém streams `http://` mesmo em páginas `https://`, mas prioriza `https://` na ordenação (`scoreSource`) e expõe metadado `requiresProxy: boolean` (true quando todas as fontes do canal são HTTP ou exigem `referer`/`agent` e o usuário está em HTTPS sem proxy configurado) para exibir aviso discreto no player privado com atalho visual orientando ativar Proxy em Ajustes.
  - Rejeita apenas URLs inválidas, `.mpd`/ClearKey e hosts em `DEAD_HOSTS`.
- **Cache isolado:** `Map<string, PrivatePlaylistResult>` em memória (limpo ao clicar em **Trancar** na área privada).

### 4.2 `saimoVodService.ts`
Baseado nos endpoints ativos verificados em `https://filmes-saimo.pages.dev/`:
- `indice.txt` -> mapeia `base: <id> <urlPrefix>` em memória; ignora bases conhecidas mortas (`desativado.invalid`, `up.kiwi`, `hubby.cx`, `corruptx.org`, `tvonhdbr.com`) ao ranquear, priorizando bases HTTPS (`nixplay.lat`) sobre HTTP.
- Resolução de tokens:
  - Se começar com `http://` ou `https://`, usa direto.
  - Se seguir `<id>:<streamPath>`, concatena `base[id] + streamPath` e acrescenta `.mp4` se `streamPath` não contiver `.`.
- `novidades.json` -> carrega a aba inicial **Novidades** com capas TMDB (`capa` + caminho) e títulos recém-adicionados/atualizados.
- `busca.txt` -> cacheado em memória sob demanda para busca instantânea por título (formato `título\ttipo(f|s)\tletra\tano`).
- `filmes-{letra}.txt` (`#`, `A`..`Z`) -> parseia linhas `título\tversao=url1,url2...` (ex.: `dub=...`, `leg=...`) com seleção de áudio/versão no player.
- `series-{letra}.txt` -> lista séries (`título\tano\tchunk\ttotalEpisodios`); ao selecionar uma série, carrega `series-{letra}-{chunk}.txt` e extrai os episódios da bloco `@<título>` organizados por temporada (`temporada\tepisodio\tversao\tfontes`).

### 4.3 `PrivatePlaylistPlayer.tsx` e `SaimoVodView.tsx`
- **`PrivatePlaylistPlayer`:**
  - Barra superior com botão **"← Voltar ao Hub"**, nome da playlist, contador de canais, botão **"Recarregar"** e link externo para a fonte.
  - Layout TV/Desktop + Mobile coerente com `LiveTvView` (player `VideoPlayer` fixo no topo no mobile, guia lateral com busca, pílulas de categoria e renderização incremental de 300 itens com botão "Carregar mais" para playlists gigantes como `iptv-org` global ou `completa.m3u`).
  - Passa `isLive={!playlist.isVod}` ao `VideoPlayer`.
- **`SaimoVodView`:**
  - Sub-abas: **Novidades**, **Buscar**, **Filmes (A–Z)** e **Séries (A–Z)**.
  - Ao escolher um filme ou episódio de série, abre o `VideoPlayer` (`isLive={false}`) com seletor de versão (`Dublado` / `Legendado` quando disponível) e aviso caso o stream seja HTTP em página HTTPS sem proxy.

### 4.4 Tratamento de Erros
- Timeout de 12s nas requisições de playlist e VOD.
- Estados explícitos de `loading`, `error` (com botão **Tentar novamente** + botão **Abrir fonte no navegador**) e `empty` ("Nenhum stream reproduzível encontrado nesta lista").
- Ao clicar em **Trancar**, a área privada limpa a sessão (`sessionStorage`), limpa o cache de playlists privadas da memória e retorna imediatamente para `PrivateLockScreen`.

---

## 5. Estratégia de Testes e Verificação

1. **Testes unitários (`vitest`):**
   - `src/services/__tests__/privateAuthService.test.ts`:
     - valida PIN padrão `3202`, rejeita PIN incorreto, valida fallback SHA-256 puro igual ao Web Crypto;
     - testa `unlockSession` / `lockSession` / `isUnlocked`;
     - testa alteração de PIN, validação de formato, reset para padrão e cooldown após 5 falhas.
   - `src/services/__tests__/privateCatalogService.test.ts`:
     - parsing M3U preservando canais `+18` (diferente do catálogo público);
     - parsing `catalogo.txt` no formato Saimo;
     - descompressão de payload GZIP (`.m3u8.gz`);
     - priorização de HTTPS e marcação correta de `requiresProxy` para canais apenas HTTP.
   - `src/services/__tests__/saimoVodService.test.ts`:
     - parsing de `indice.txt` e resolução `<baseId>:<path>` com/sem extensão;
     - parsing de `filmes-A.txt` (múltiplas versões `dub`/`leg` e ordenação HTTPS primeiro);
     - parsing de `series-A.txt` e extração de episódios de `series-A-0.txt`;
     - parsing de `busca.txt`.
2. **Checks de qualidade:**
   - `npm test` (todos os testes verdes)
   - `npm run lint` (`oxlint` sem erros)
   - `npm run build` (`tsc -b && vite build` sem erros)
3. **Verificação funcional no app:**
   - Abrir localmente via `npm run dev` / `vite preview`, testar desbloqueio com `3202`, verificar as 3 seções (**Sites**, **GitHub**, **Saimo**), carregar playlists (incluindo `.m3u8.gz` e `Filmes Saimo`) e confirmar que clicar em **Trancar** limpa o acesso e não afeta a aba **Ao Vivo**.
