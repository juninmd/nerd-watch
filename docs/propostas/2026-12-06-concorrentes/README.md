# Proposta: aproximar o nerd-watch dos concorrentes (2026-12-06)

Método: comparação por conhecimento dos produtos (Stremio, Plex, Jellyfin, Infuse, Netflix, Letterboxd, Trakt) contra o app rodando com `bun run seed`. A busca na web devolveu só comparativos genéricos, então **o que cada concorrente faz não foi confirmado em documentação oficial**; o que está abaixo do nível do app foi visto nos prints.

## O que o app já tem no nível dos rivais (não repropor)
Continuar assistindo com barra de progresso, pular abertura (IntroDB), cast, legendas com ajuste, scrobble Jellyfin/Trakt, agenda, estatísticas, busca por paleta (Ctrl K), várias fontes (torrent, Telegram, Drive, Jellyfin, Plex...), Brotli e cache de assets.

## Lacunas e proposta, em ordem de impacto/risco

| # | Lacuna (rival que faz melhor) | Proposta | Ganho | Risco | Neste PR |
|---|---|---|---|---|---|
| 1 | Catálogo vazio de fábrica: Stremio abre já com Popular de filmes e séries; aqui Explorar > Catálogos é uma tela vazia até colar um manifest | Botão "Instalar catálogo Cinemeta" (manifest oficial, sem chave) no estado vazio, com os trilhos distinguidos por tipo ("· Filmes", "· Séries") | Primeira visita deixa de ser beco sem saída | Baixo (ação do usuário, mesma API de addons) | Sim |
| 2 | Cartazes só depois de rolar no celular: Plex/Netflix mostram a grade primeiro; a Biblioteca gastava 680 px de filtros em 390 px | Status em faixa rolável, Origem e Ordenar lado a lado, rótulo "Todas" | Grade começa em 536 px (−144 px, −21%) | Baixo (só classes) | Sim |
| 3 | Dock do celular (Infuse/Plex mobile): barra de abas atual é custom | `MobileTabs` agora usa o `Dock` do Sonido (ícones; rótulo no foco/ativo e `aria-label`) | Menos código local, mesmo visual do sistema | Médio: some o rótulo de texto sempre visível | Sim (2º commit) |
| 4 | Busca vazia sem prateleiras (Netflix/Stremio mostram "em alta" antes de digitar) | Os dois primeiros trilhos dos catálogos instalados aparecem sob a Buscar vazia | Descoberta sem digitar | Baixo | Sim (2º commit) |
| 5 | Barra de progresso nos cartões de "Em andamento" (Plex/Jellyfin) | Barra a partir da posição salva neste navegador do episódio anunciado no cartão (só com duração conhecida; sem dado, sem barra) | Reconhecimento rápido | Baixo | Sim (2º commit) |

## Evidências do 2º commit
`dock-390-{antes,depois}.png`, `dock-390-mais-depois.png`, `busca-{1280,390}-{antes,depois}.png`, `andamento-{1280,390}-{antes,depois}.png`.
O progresso de "Em andamento" só existe para títulos TMDB/TVmaze com id numérico, onde a rota de reprodução é conhecida; Telegram e manuais seguem sem barra.

## Performance (medido, Playwright em Chromium local, build de produção, seed de 26 títulos)

| | Antes | Depois |
|---|---|---|
| Entrada JS | 444,4 kB | 445,8 kB |
| CSS | 528,4 kB | 528,8 kB |
| Brotli total | 292,9 kB | 294,0 kB |
| Home 1280: DCL / LCP | 196 / 412 ms | 129 / 344 ms (variação de execução; nenhuma mudança no caminho da home) |

Conclusão honesta: o app já serve Brotli, `Cache-Control` e carrega por rota (60 chunks); não há ganho de performance neste PR, e ele não regride. **Lighthouse não foi rodado** (sem ferramenta no ambiente).

## Evidências
Prints em esta pasta: `biblioteca-390-{antes,depois}.png`, `biblioteca-1280-{antes,depois}.png`, `explorar-1280-antes.png`, `explorar-1280-vazio-depois.png`, `explorar-1280-cinemeta-depois.png`, `explorar-390-cinemeta-depois.png`.
