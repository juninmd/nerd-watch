# Rodada "substituir a Netflix" (2026-12-20)

Quatro leituras independentes do app, feitas por agentes com papéis separados, e o que já virou código.

| Documento | Papel | Limite declarado |
| --- | --- | --- |
| [discovery.md](discovery.md) | O que Netflix, Plex, Jellyfin, Stremio e Infuse fazem de melhor, e o que já existe aqui | Só resultados de busca; páginas não abertas. "Falta" = grep não achou |
| [critica.md](critica.md) | Nota 0 a 10 em 8 áreas e ranking de entregas | Julgamento, não métrica; player e torrent não exercitados |
| [usuario.md](usuario.md) | Uso real no navegador (390 e 1280 px, teclado) com 13 atritos | Só o play direto do Archive.org; sem addon, torrent real nem Telegram |
| [revisao-351-354.md](revisao-351-354.md) | Revisão adversarial dos dois primeiros PRs | Só leitura de código |

## Notas da crítica

Busca 4 · Playback 4 · Legendas 6 · Continuar 7 · Recomendações 3 · Perfis 0 · Offline 1 · UI de TV/trailer 2.

## Situação dos achados

| Achado | Estado |
| --- | --- |
| Pular abertura automático e contagem do próximo ajustável | Feito (#351) |
| Sem botão "Assistir"; rótulo enganoso (revisão) | Feito (#354): "Assistir" só onde a ficha já tem player, senão "Ver fontes" |
| Setas do teclado não andam nos carrosséis | Feito (#354) |
| Hero sem preview de trailer | Feito (#355), só títulos TMDB; consumo de banda e bateria não medidos |
| Recomendações só do TMDB, ignoram abandono e gênero | Em PR separado: "Da sua fila, pra hoje" por gosto local |
| Hero sem imagem/fallback de marca quando falta TMDB | Aberto |
| Ficha em abas, episódios com progresso | Aberto |
| Menu rápido de CC no player; busca de legenda com fallback por nome e ano | Aberto |
| Busca local com FTS5 e dedupe entre fontes | Aberto (a biblioteca filtra no cliente; avaliar o ganho com biblioteca pequena antes) |
| Pré-carga do próximo episódio no torrent; telemetria de stall | Aberto |
| Pulo de abertura silencioso (sem "Desfazer") e janela de 3 s | Aberto (ressalva da revisão do #351) |
| Perfis de família e controle parental | Aberto, risco alto (`profile_id` em 4 tabelas, backup e sync) |
| Offline para fontes diretas | Aberto |
| Sync com refetch no foco e relógio do servidor; videoHash | Aberto |

Fora desta rodada, em outras threads: Android com cast, IPTV (#353) e atualização automática de addons (#349).
