# Crítica implacável do nerd-watch (2026-12-20)

Método: leitura de código (arquivo:linha) + execução real (`bun run seed`, `build:client`, servidor em :3399, Playwright 1280/390; prints em `critica/`). TMDB sem chave: tudo que depende de TMDB foi lido, não executado. Não rodei player real nem torrent.

Veredito: é um **rastreador pessoal de biblioteca com player acoplado**, não um app de streaming. Contra Netflix/Plex/Jellyfin/Stremio/Infuse perde em tudo que é "play e esquece": descoberta, perfis, offline, preview. Ganha em: fontes múltiplas (Stremio addons, Telegram, torrent, Drive), sync de posição local-first, ajuste de legenda.

## 1. Busca / catálogo grande — 4/10
- Existe: busca multi-fonte (tmdb/archive/tvmaze/anilist/addons) com resultado por fonte (`src/server/routes/search.ts:17-60`), sugestões (`search-suggest.ts`), histórico (`catalog/search-history.ts`).
- Pior que o mercado: sem dedupe entre fontes (o mesmo filme aparece 3x; já listado como pendente na nota competitor-pass). Biblioteca filtra **no cliente** com `includes` (`library/library-filter.ts:22`): sem FTS, sem busca por elenco/gênero/ano, sem tolerância a erro de digitação; carrega tudo. Sem filtros combinados (gênero × ano × nota) como Plex/Jellyfin. Sem busca por voz/TV.
- Menor entrega: SQLite FTS5 em `titles` (título+sinopse+elenco) com `/api/library/search?q=&limit=&offset=` paginado, e dedupe por (título normalizado, ano) na busca.

## 2. Playback sem engasgo — 4/10
- Existe: plano direct/remux/transcode via ffmpeg (`src/server/media/plan.ts`, `service.ts`), cache de transcode (`media/cache.ts`), detecção de buffering (`player/player-buffering.ts`), recuperação (`player-recover.ts`), wake-lock.
- Pior: transcode sai como MP4 progressivo, **sem HLS/ABR** (grep por hls/m3u8/MediaSource em `src/server/media`: zero). Sem troca de qualidade conforme banda (Netflix/Jellyfin), sem pré-carga do próximo episódio (grep `preload|prefetch` em `player/`: nada), sem métrica de stall. Torrent no navegador: engasgo depende do enxame; nenhuma telemetria.
- Menor entrega: contador de stalls/startup-time no player (`isBuffering` já existe) persistido localmente + `preload="auto"` do próximo episódio da fila; só depois HLS.

## 3. Legendas automáticas sincronizadas — 6/10 (melhor área)
- Existe: addons de legenda + OpenSubtitles, ranking por release (`providers/subtitles/release-match.ts`), atraso por atalhos e lembrado por título, alinhamento por histograma (`src/shared/subtitles/sync.ts`), trilhas embutidas do Telegram já ligadas (`player/embedded-captions.ts`, `player-dock.ts:159`; a nota de memória que dizia "não feito" está desatualizada).
- Pior: nada de **videoHash** (match exato do OpenSubtitles/Stremio), sem geração (Whisper) nem tradução; alinhamento só contra outra legenda, não contra o áudio; sem legenda embutida para torrent/MKV via ffmpeg no navegador.
- Menor entrega: videoHash (64 KiB início/fim) enviado ao addon/OpenSubtitles e, quando o alinhamento recusa, aviso explícito com sugestão do próximo candidato.

## 4. Continuar de onde parou entre dispositivos — 7/10
- Existe: `playback_positions` no servidor (`db/database.ts:97`), sync local-first com fila, debounce 12 s e merge (`player/playback-sync.ts`, `playback-merge.ts`), teto 5000 linhas (`repo/playback.ts:34`), progresso vinculado a "Onde parei".
- Pior: sem push/tempo real (outro aparelho só vê no próximo GET); resolução de conflito por `at` do cliente (relógio errado = perde posição); sem "continuar no TV/cast" com handoff; um único dono (sem perfil).
- Menor entrega: refetch no foco/`visibilitychange` + conflito por relógio do servidor, com teste de dois clientes.

## 5. Recomendações personalizadas — 3/10
- Existe: `recommendations/for-you.ts` (89 linhas): sementes = 6 títulos assistidos nota ≥7, soma ponderada das recomendações **do TMDB** por semente, com "porque você viu X".
- Pior: depende 100% do TMDB (sem chave = vazio; só títulos com id numérico TMDB); ignora gênero, elenco, abandono (`dropped`), tempo assistido, recência de gosto; sem "top 10", "em alta", "novos episódios de quem você segue" como carrinho; só 1 prateleira. Netflix tem dezenas de linhas.
- Menor entrega: perfil de gosto local (gêneros/ano/decadência temporal, `dropped` negativo) para reordenar e criar 2–3 prateleiras ("Porque você viu X", "Mais <gênero>", "Esqueceu de terminar").

## 6. Perfis de família — 0/10
- Existe: nada. Zero ocorrências de profile/perfil/user_id no schema; `ACCESS_TOKEN` único (`http/access.ts`) é só portão. Biblioteca, progresso, notas e recomendações são globais.
- Pior: toda a família compartilha progresso e "Para você"; sem perfil infantil/PIN/classificação etária; Netflix/Plex/Jellyfin/Infuse têm isso desde sempre.
- Menor entrega: tabela `profiles` + coluna `profile_id` em `library_entries`, `playback_positions`, `library_history` (migração idempotente com perfil "default"), seletor no topo, cookie/localStorage. Grande, por isso vem depois do que é barato.

## 7. Download offline — 1/10
- Existe: PWA com cache da casca (`pwa/sw.ts`: rede-primeiro, NÃO cacheia vídeo; `shell-cache.ts` ignora Range). Backup/export da biblioteca.
- Pior: não baixa conteúdo; offline só abre a casca. Netflix/Plex/Jellyfin/Infuse baixam por episódio.
- Menor entrega: "Baixar para este aparelho" só para fontes diretas/MP4 (Archive/Commons/PeerTube) via Cache Storage/OPFS com Range e quota visível; DRM-less e legal por ser domínio público. Não prometer para torrent.

## 8. UI de TV com trailers ao focar/passar o mouse — 2/10
- Existe: tema/estilo cinematográfico forte, carrosséis, hero (`home/home-stage.tsx`), tilt/brilho no cartão (`ui/card-pointer.ts`, só efeito visual), trailer em iframe YouTube só na ficha (`player/trailer-embed.tsx`, botão "Trailer" rola até o iframe, `title-page-tmdb.tsx:109`), tela de cast para TV via DLNA (`cast/tv-page.ts`).
- Evidência de execução: hover no pôster (`critica/home-hover-1280.png`) só amplia/brilha; nenhum `<video>`/preview. Navegação por D-pad/foco espacial na home: não vi (atalhos de teclado em `app/`, sem mapa espacial). Com TMDB desligado não há trailer nenhum; os cartões do seed são gradientes com iniciais (parece protótipo sem chave).
- Menor entrega: preview mudo do trailer no hero após ~1,2 s de foco/hover (com `prefers-reduced-motion`/saveData desligando), e foco espacial com setas nos carrosséis.

## Ranking de entregas (1 PR cada)
| # | PR | Pronto quando | Risco |
|---|---|---|---|
| 1 | Busca FTS5 paginada + dedupe entre fontes | teste de rota: acento/typo/elenco acham; 10k títulos < 50 ms no `bun run bench`; busca não repete (título,ano) | migração FTS e reindex; manter fallback |
| 2 | Perfil de gosto + 3 prateleiras (offline do TMDB) | teste puro: `dropped` penaliza, gênero pesa; prateleiras aparecem no seed sem chave | pouca base de dados; validar com prints |
| 3 | Preview de trailer no hero/hover + foco com setas | print 1280/390 com preview; reduced-motion/saveData desligam; teste do foco espacial | YouTube embed bloqueado por sandbox/CSP; bateria no celular |
| 4 | Telemetria de stall + preload do próximo episódio | teste do contador; startup e stalls num painel de Estatísticas | preload gasta banda/torrent |
| 5 | Perfis de família (default migrado) | migração reversível, dois perfis com progresso diferente em teste de rota | toca 4 tabelas, backup e sync |
| 6 | Sync: refetch no foco + relógio do servidor | teste com dois clientes e relógio errado converge | contrato do `PUT /playback/:key` |
| 7 | Offline de fontes diretas (Archive/Commons/PeerTube) | e2e: baixa, desliga rede, reproduz; quota mostrada | tamanho/quota do navegador, Range no SW |
| 8 | videoHash para legendas | teste com arquivo fixture: hash igual ao de referência OpenSubtitles | só vale para stream que o servidor lê |

Ordem justificada: 1–3 sobem a impressão de produto na primeira visita (maior delta de nota por esforço); 4 dá medição antes de mexer em HLS; 5 é o maior atraso estrutural mas custoso; 7–8 são ganhos de nicho.

## Limites desta crítica
TMDB/OpenSubtitles/Telegram sem credencial: comportamento com dados reais não foi executado. Player/torrent não exercitado. Sem Lighthouse nem benchmark. Notas 0–10 são julgamento meu, não métrica.
