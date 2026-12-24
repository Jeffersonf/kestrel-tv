# DESIGN.md — kestrelTV

Direção visual unificada com a família de apps do mesmo dono (**Tuiuiú**, **Coruja**, **Andorinha** e **Falcão**): fundo preto puro (`#000000`), superfícies grafite agrupadas (`#1C1C1E` / `#2C2C2E`), cantos generosos, tipografia limpa (`Inter`) com números tabulares, poucos controles e foco claro para controle remoto na TV.

## 1. Regras de Cor

| Token | Valor | Uso |
|---|---|---|
| `bg` | `#000000` | Fundo principal da tela (OLED / zero peso de GPU) |
| `surface` | `#1C1C1E` | Cards, painéis, barra de navegação, OSD e drawer |
| `surface-raised` | `#2C2C2E` | Inputs, chips inativos, botões secundários, hover |
| `surface-pressed` | `#3A3A3C` | Estado pressionado |
| `separator` | `#38383A` | Bordas de `1px` e divisores de lista |
| `label` | `#FFFFFF` | Texto primário e preenchimento do estado ativo ("On") |
| `label-secondary` | `#A1A1A8` | Subtítulos, metadados e itens inativos |
| `label-tertiary` | `#6E6E74` | Dicas discretas e rótulos de apoio |
| `live` | `#30D158` | Exclusivo para ponto/indicador "Ao vivo" e switches ativos |
| `alert` / `alert-text` | `#E60128` / `#FF4D63` | Exclusivo para erro, falha de sinal, mudo e remoção |

- **Sem bordas externas duras:** cards e painéis `#1C1C1E` repousam diretamente sobre o fundo `#000000` (fiel aos renders reais de Tuiuiú e Coruja). Divisores internos sutis apenas em `rgba(255,255,255,0.06)`.
- **Hierarquia real de seleção:** abas e linhas selecionadas usam grafite suave (`#2C2C2E` / `#3A3A3C` com texto branco e ponto verde `#30D158` no canal no ar). **Branco cheio (`#FFFFFF`) com texto preto (`#000000`)** fica reservado apenas para a ação principal da tela (`Tela cheia`, `Salvar`, `Marcar`) e filtros pílula ativos.
- **Verde** só indica "Ao vivo" ou switch ligado. **Vermelho** só indica erro, alerta ou ação destrutiva.
- **Zero gradientes decorativos, zero `backdrop-blur` sobre vídeo e zero emojis unicode na UI** (somente ícones Lucide SVG monocromáticos).

## 2. Tipografia

- Família: `Inter`, `system-ui`, `-apple-system`, sans-serif.
- **1 único `<h1>` por tela**, tracking levemente negativo (`-0.025em`), peso `700`.
- Horários, números de canal e placares sempre em `tabular-nums`.

## 3. Formas

- Vídeo e cards principais: `20px` a `22px` (`rounded-[20px]` / `rounded-[22px]`), borda fina `1px solid #38383A`.
- Linhas internas: `14px` (`rounded-[14px]`).
- Controles, campos e botões secundários: `12px` (`rounded-xl`).
- Abas e cápsulas de navegação/status: `9999px` (`rounded-full`).

## 4. Performance e Acessibilidade (TV / Mobile)

- Sem `transition: all`: transições curtas (`150ms–200ms`) restritas a `opacity`, `transform`, `background-color`, `border-color` e `color`.
- `@media (prefers-reduced-motion: reduce)` respeitado integralmente.
- Hover restrito a `@media (hover: hover) and (pointer: fine)`.
- Foco visível de alto contraste para controle remoto (`outline: 2px solid #FFFFFF; outline-offset: 2px`).
- Buffer HLS leve (`10s / 16 MB`, sem prefetch agressivo) e listas paginadas para 60fps em Android TV.
