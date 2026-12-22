# 0012. Modo TV na mesma interface

**Status:** aceita (2026-12-22)

## Contexto
O app precisa ser usado do sofá, só com o controle remoto. O teclado já andava entre cartões (`ui/spatial-nav.ts`), mas menus, filtros, campos e diálogos ficavam de fora, e a TV manda Voltar e as teclas de mídia só pelo número.

## Decisão
- **Uma interface só.** `<html data-tv>` liga letras maiores (`styles/tv.css`) e a navegação (`src/client/tv/`). Nenhuma tela tem versão de TV.
- **Liga sozinho** pelo user agent; Ajustes ou `?tv=1` forçam. É preferência do aparelho.
- **Navegação genérica por geometria** (`tv-geometry.ts`): qualquer controle visível é alcançável sem a tela saber da TV. Ouve na captura e engole a tecla, porque os componentes do Sonido também reagem a setas.
- **Tela inteira por CSS**, não pela API, que exige um gesto que a TV nem sempre reconhece.
- **Casca Tizen** (`tizen/`), como a do Android: dentro de um app as setas chegam como tecla; no navegador da Samsung podem mover um ponteiro.

## Alternativas
- Interface própria para TV: duplicaria cada tela.
- Biblioteca de navegação espacial: exigiria registrar cada controle, e o app não tem outra lib de UI (ADR 0007).

## Consequências
- Controle novo funciona na TV se for um elemento nativo ou tiver `role`. Botão que aparece por instantes no player recebe `data-tv-autofocus`.
- Vídeo de embed (YouTube) continua com os controles do próprio site, que o app não alcança.
- Voltar atrás: desligar em Ajustes, ou reverter a PR. Não há dado salvo no servidor.
