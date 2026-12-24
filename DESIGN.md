# Visual do kestrelTV

Mesmo visual do Tuiuiú, do Falcão e da Coruja, com a disposição de um app de TV. Escuro é o padrão; claro e automático ficam em Ajustes. O player e o que fica sobre o vídeo são sempre escuros (`data-theme="dark"` no player).

## Cores (`src/index.css`)

| Token | Escuro | Claro | Uso |
|---|---|---|---|
| bg | #0B0D0A | #F7F7F8 | Fundo |
| surface | #121412 | #FFFFFF | Cartões, lista, barra de baixo |
| subtle | #1A1C1A | #F1F1F4 | Campos |
| pill | #232523 | #E9E9ED | Botões secundários |
| hair | #262826 | #E4E4E8 | Bordas de 1px |
| label / label-2 | #F4F6F2 / #A4A9A2 | #141416 / #5F5F66 | Textos |
| primary | #7C3AED | igual | Ação principal, item escolhido, linha em foco |
| accent / soft | #B48DFF / #2B1F47 | #6D28D9 / #ECE3FD | Ícones e canal no ar |
| live / alert | #4ADE80 / #F87171 | #1E7D34 / #D70015 | Ao vivo / falha e remover |

Regras: roxo é o que está ligado, escolhido ou em foco; verde só para "ao vivo"; sem vidro nem transparência; sem texto explicando a tela. Os logos dos canais ficam sobre placa escura nos dois temas, porque foram desenhados para fundo escuro.

## Letra e formas

DM Sans (OFL, em `src/assets/fonts`), pesos 400 e 500. Números com `tnum`. Cartões 20px, linhas e campos 14px, botões e abas em pílula, janelas 28px. Ícones Material Rounded em `components/common/Icon.tsx`.

## Controle remoto

- `hooks/useSpatialNav.ts` move o foco. Cada coluna ou faixa é um `data-nav-group`; `data-nav-start` marca por onde começar e `data-active` o item escolhido, que recebe o foco ao entrar no grupo.
- Janela aberta usa `data-nav-modal` e segura o foco dentro dela.
- Linha em foco (`.row`) fica inteira roxa; botão em foco ganha contorno de 3px. Nada essencial depende de passar o mouse.
- Em tela cheia quem trata as setas é o `VideoPlayer`; com a lista aberta, o `FullscreenChannelDrawer`.

## Tamanhos de tela (`tailwind.config.js`)

`tv` (900px ou mais, ou deitado a partir de 640px) usa abas em cima e lista ao lado do vídeo. Abaixo disso é o celular em pé. `low` é o celular deitado.

## Ícone

`public/icons/icon.svg`: quiriquiri (American kestrel) de perfil, fundo roxo da família. Os PNGs saem dele.
