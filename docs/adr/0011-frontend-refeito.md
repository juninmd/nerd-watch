# 0011. Frontend refeito: uma peça de cada

**Status:** aceita (2026-12-22)

## Contexto
O visual cresceu por camadas: `projetor*.css`, `home-stage*.css`, `streaming.css` e `layout.css` se corrigiam umas às outras, havia dois destaques (Início e ficha), três trilhos, dois cartões de episódio e um cabeçalho por tela. O menu lateral e a cápsula do topo foram reprovados.

## Decisão
- **Casca:** cinco destinos em texto no topo (`app/topbar.tsx`); no celular, os mesmos cinco numa barra inferior (`app/tab-bar.tsx`). Ajustes fica no menu da conta. `PRIMARY_NAV` e `SECTIONS` em `app/nav-model.ts` são a única lista.
- **Uma peça de cada:** `ui/billboard.tsx` (destaque do Início, ficha, pessoa, canal e item de addon), `ui/rail.tsx`, `ui/page-head.tsx`, `ui/filter-popover.tsx`, `ui/stat-strip.tsx`, `catalog/title-screen.tsx` (ficha de qualquer fonte) e `catalog/episode-card.tsx`.
- **Visual:** fundo quase preto neutro, âmbar só em progresso e item atual, botão principal claro, uma fonte (Inter Tight), superfícies sem vidro. A cor sai de `styles/tokens.css`; os outros temas do Sonido continuam valendo.
- **Sonido** segue nos controles (botão, campo, diálogo, menu, gráfico), não nas peças de cinema.
- **Filtros da Biblioteca na URL**, para voltar e recarregar sem perder a escolha.

## Alternativas
- Retocar as folhas antigas: mais barato agora, mas cada ajuste já exigia vencer a especificidade de outra folha.
- Levar destaque e trilho para o Sonido: adiado, porque só este app os usa.

## Consequências
- Nenhuma rota, atalho nem dado salvo mudou; voltar atrás é reverter a PR.
- A biblioteca passa a devolver `title.overview` (campo novo e opcional, só no que está em andamento) para o destaque mostrar a sinopse.
- A opção "menu no topo" dos Ajustes deixou de existir, porque só há um formato de navegação.
- Tela nova usa as peças acima; estilo próprio só para o que for exclusivo dela, em `styles/screens.css`.
