# Proposta: aproximar o nerd-watch dos concorrentes (2026-12-06)

Método: comparação por conhecimento dos produtos (Stremio, Plex, Jellyfin, Infuse, Netflix, Letterboxd, Trakt) contra o app rodando com `bun run seed`. A busca na web devolveu só comparativos genéricos, então **o que cada concorrente faz não foi confirmado em documentação oficial**; o que está abaixo do nível do app foi visto nos prints.

## O que o app já tem no nível dos rivais (não repropor)
Continuar assistindo com barra de progresso, pular abertura (IntroDB), cast, legendas com ajuste, scrobble Jellyfin/Trakt, agenda, estatísticas, busca por paleta (Ctrl K), várias fontes (torrent, Telegram, Drive, Jellyfin, Plex...), Brotli e cache de assets.

## Lacunas e proposta, em ordem de impacto/risco

| # | Lacuna (rival que faz melhor) | Proposta | Ganho | Risco | Neste PR |
|---|---|---|---|---|---|
| 1 | Catálogo vazio de fábrica: Stremio abre já com Popular de filmes e séries; aqui Explorar > Catálogos é uma tela vazia até colar um manifest | Botão "Instalar catálogo Cinemeta" (manifest oficial, sem chave) no estado vazio, com os trilhos distinguidos por tipo ("· Filmes", "· Séries") | Primeira visita deixa de ser beco sem saída | Baixo (ação do usuário, mesma API de addons) | Sim |
| 2 | Cartazes só depois de rolar no celular: Plex/Netflix mostram a grade primeiro; a Biblioteca gastava 680 px de filtros em 390 px | Status em faixa rolável, Origem e Ordenar lado a lado, rótulo "Todas" | Grade começa em 536 px (−144 px, −21%) | Baixo (só classes) | Sim |
| 3 | Dock do celular (Infuse/Plex mobile): barra de abas atual é custom | Trocar `MobileTabs` pelo Dock do Sonido | Menos código local, mesmo visual do sistema | Médio (aguarda aval) | Não |
| 4 | Busca vazia sem prateleiras (Netflix/Stremio mostram "em alta" antes de digitar) | Reaproveitar os trilhos do Cinemeta na tela Buscar quando ele estiver instalado | Descoberta sem digitar | Baixo | Não |
| 5 | Barra de progresso nos cartões de "Em andamento" (Plex/Jellyfin) | Hoje só "Continuar assistindo" tem; falta dado de duração por título | Reconhecimento rápido | Médio (precisa de dado novo) | Não |

## Performance (medido, Playwright em Chromium local, build de produção, seed de 26 títulos)

| | Antes | Depois |
|---|---|---|
| Entrada JS | 444,4 kB | 444,4 kB |
| CSS | 528,4 kB | 528,8 kB |
| Brotli total | 292,9 kB | 293,2 kB |
| Home 1280: DCL / LCP | 196 / 412 ms | 129 / 344 ms (variação de execução; nenhuma mudança no caminho da home) |

Conclusão honesta: o app já serve Brotli, `Cache-Control` e carrega por rota (60 chunks); não há ganho de performance neste PR, e ele não regride. **Lighthouse não foi rodado** (sem ferramenta no ambiente).

## Evidências
Prints em esta pasta: `biblioteca-390-{antes,depois}.png`, `biblioteca-1280-{antes,depois}.png`, `explorar-1280-antes.png`, `explorar-1280-vazio-depois.png`, `explorar-1280-cinemeta-depois.png`, `explorar-390-cinemeta-depois.png`.
