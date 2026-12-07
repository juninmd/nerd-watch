# Integração Stremio — auditoria e rodada 1 (2026-12-06)

Testado com Cinemeta e Torrentio reais (sem mock), servidor com `DB_PATH` temporário.

## Achados corrigidos
| Achado | Evidência real | Correção |
| --- | --- | --- |
| `extra[].isRequired` ignorado: o Cinemeta lista `last-videos`/`calendar-videos` (exigem ids internos do app do Stremio) e `year` (gênero obrigatório) | "8 catálogos" no addon, 2 trilhos inúteis em Descobrir | catálogo com filtro obrigatório que não sabemos preencher é descartado; `genre` obrigatório usa o primeiro gênero e some o "Todos"; `search` obrigatório não vira trilho |
| Manifest guardado na instalação nunca atualizava | catálogos novos só apareciam reinstalando | a verificação de status (já feita ao abrir Addons) grava o manifest novo |
| 429/502/503/504 do addon viravam erro na hora | Torrentio e Cinemeta ficam atrás do Cloudflare | uma nova tentativa, respeitando `Retry-After` (teto 1,5 s) |
| `staleError` do protocolo ignorado | Torrentio publica `staleError: 604800` | última resposta boa serve se o addon cair (teto 1 h, só quando o addon declara) |

## Auditoria: o que já estava certo
manifest/catalog/meta/stream/subtitles, `stremio://`, redirect com checagem de host, `cacheMaxAge`, `idPrefixes` por recurso, `behaviorHints`, vídeos de aviso de debrid, fan-out com concorrência.

## Não feito (candidatos)
Miniatura/sinopse/data dos episódios (`videos[].thumbnail|overview|released`), `behaviorHints.proxyHeaders`, `addon_catalog`, extras de legenda (`videoHash`, `filename`), botão "Configurar" para addons `configurable`, reordenar addons, reprodução de torrent no navegador com peers reais (não verificada).
