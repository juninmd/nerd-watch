# 0009. Paleta "Nebula Violet" no lugar do coral

**Status:** substituída pela [0011](0011-frontend-refeito.md)

## Contexto
O tema padrão do app, `sala-escura`, usava um acento coral (`#ff907b`) sobre uma base quase preta. O protótipo no Stitch foi refeito com uma paleta violeta e a troca foi aprovada; faltava levar a mesma paleta para o app de verdade, sem mudar layout, tipografia ou componentes.

## Decisão
O tema `sala-escura` passa a usar a paleta **Nebula Violet**, mapeada só nos tokens semânticos do Sonido em `src/client/styles/sonido-theme.css`:

| Papel | Token | Valor |
|---|---|---|
| Fundo | `--sn-color-bg` | `#0e0b14` |
| Superfícies | `--sn-color-surface` / `-2` / `-hover` | `#171223` / `#221a30` / `#2a2038` |
| Bordas | `--sn-color-border` / `-soft` | `#3b2f4f` / `#2b2138` |
| Texto | `--sn-color-text` / `-dim` / `-faint` | `#f6f1fb` / `#c3b4d8` / `#9d8fb0` |
| Acento | `--sn-color-accent` / `-2` | `#a78bfa` / `#c9b8ff` |
| Texto sobre acento | `--sn-color-on-accent` | `#190f2b` |

O gradiente primário vai de `#a78bfa` a `#c9b8ff`. Como o acento agora é claro, o rótulo de botão primário é escuro (`#190f2b`), não branco.

Fora do CSS, a mesma paleta foi aplicada ao ícone/PWA (`src/client/pwa/icon.svg`, `manifest.webmanifest`), à tela de login do servidor (`src/server/http/access-page.ts`), à página offline (`src/client/pwa/shell-cache.ts`) e ao cartão "Meu ano" (`src/client/stats/share-card.ts`).

## Consequências
- O `id` do tema continua `sala-escura`: preferência salva, atalho `v` e links existentes seguem válidos.
- Contraste dos textos sobre as quatro superfícies fica entre 5,1:1 e 17,6:1 (AA); rótulo escuro sobre o acento fica em 6,7:1.
- Os outros temas do Sonido não mudam; só o tema padrão do Nerd Watch é remapeado.
- O nó "Design System" do projeto Stitch não aceita atualização no formato V2, então as telas do protótipo foram recoloridas pelo HTML; telas novas geradas lá podem nascer com o coral antigo.
