# Discovery: o que falta para o nerd-watch substituir a Netflix

Data: 2026-12-20. Método: WebSearch (resultados de busca, páginas não abertas por completo) + leitura por grep/head do código em `src/`. Esforço: P (≤1 dia), M (2–5 dias), G (>1 semana). Todas as estimativas respeitam local-first (sem servidor próprio; só APIs públicas de terceiros ou dados no SQLite local).

**Limites da pesquisa.** Cada afirmação traz a URL que o buscador retornou. "NÃO CONFIRMADO" marca o que a busca não comprovou. Não achei post primário do Netflix TechBlog sobre prefetch/playback start, nem como o Stremio prioriza peças, nem o comportamento de Disney+ e Apple TV. Quem for implementar deve abrir a fonte primária antes. A coluna "Status no código" vem de grep e leitura parcial: onde digo "existe", citei o arquivo; "falta" significa que não achei, não que li tudo.

## 1. Busca rápida em catálogo grande

| # | Ideia | Fonte | Status no código | Esforço |
|---|---|---|---|---|
| 1.1 | Índice FTS5 com prefixo (`prefix='2 3'`, `term*`) para typeahead no catálogo local | https://sqlite.org/fts5.html | Falta. Não há FTS5/trigram em `src/` (grep). `src/server/routes/search-suggest.ts` consulta o TMDB com cache de 10 min, não o catálogo local. | M |
| 1.2 | Trigram (SQLite ≥ 3.34) para substring e erro de digitação; fallback `LIKE` para 1–2 caracteres | https://sqlite.org/forum/forumpost/76b444bebe?t=c , https://github.com/simonw/sqlite-fts5-trigram | Falta. Fuzzy não confirmado: as fontes não tratam tolerância a typos. | M |
| 1.3 | Sugestões instantâneas locais primeiro, remotas depois (mescla) | NÃO CONFIRMADO: nenhuma fonte achada sobre o typeahead da Netflix | Parcial: `search-suggest.ts` deduplica por título+ano, mas só remoto. | P |
| 1.4 | Busca por pessoa, gênero e humor ("filmes de 90 min") | NÃO CONFIRMADO (sem fonte) | Parcial: existe `providers/tvmaze-people.ts`. Busca por filtro de duração: falta. | M |

## 2. Playback sem engasgo (buffer, bitrate, pré-carga)

| # | Ideia | Fonte | Status no código | Esforço |
|---|---|---|---|---|
| 2.1 | Pré-carregar o próximo episódio (primeiros MB) enquanto o atual termina | Só pesquisa acadêmica: https://gnan.ece.gatech.edu/archive/shruti-hotedge20.pdf . O que a Netflix faz: NÃO CONFIRMADO. | Falta. O próximo episódio é calculado em `src/client/player/episode-play-model.ts` e mostrado em `episode-play-page.tsx`, mas não achei preload (grep por prefetch/preload sem resultado no player). | M |
| 2.2 | Prioridade de peças por prazo (deadline) perto da posição de reprodução, em vez de só `sequential` | https://libtorrent.org/streaming.html , https://www.mintlify.com/webtorrent/webtorrent/guides/streaming (WebTorrent: busca sob demanda perto do cursor). Como o Stremio faz: NÃO CONFIRMADO. | Parcial: `src/server/torrent/engine.ts:403` usa `strategy: 'sequential'`. Seek no meio do arquivo depende do que o WebTorrent já faz; não verifiquei. | M |
| 2.3 | Limitar torrents ociosos enquanto um stream toca (reservar banda ao que está sendo assistido) | https://hub.docker.com/r/androshack/stremio-libtorrent-server | Não verificado no engine. Provável que falte. | P |
| 2.4 | Remux/transcodificação só quando o navegador não decodifica (evita custo sem necessidade) | NÃO CONFIRMADO como prática da Netflix | Existe: `src/server/media/plan.ts` (`decidePlan`, `browserDecodable`, `chooseAudio`) e `remux.ts`. | — |
| 2.5 | Indicador de buffer e recuperação de erro | — | Existe: `player-buffering.ts`, `player-recover.ts`, `player-error.ts`. | — |
| 2.6 | Bitrate adaptativo (ABR/HLS multi-qualidade) de origem local | NÃO CONFIRMADO: a busca sobre Netflix não retornou fonte primária | Falta (não há geração de variantes). Custo alto de CPU local. | G |

## 3. Legendas automáticas sincronizadas

| # | Ideia | Fonte | Status no código | Esforço |
|---|---|---|---|---|
| 3.1 | Baixar legenda do OpenSubtitles com um toque, casando pelo release | https://firecore.com/infuse (Infuse) | Existe: `providers/opensubtitles.ts`, `providers/subtitles/release-match.ts`, `stremio-addon.ts`. | — |
| 3.2 | Sincronia automática por áudio (ffsubsync/alass) | https://github.com/BhaturaGuy/autosubsync-mpv (leva ~20–30 s; falha com comerciais). Kodi não tem nativo: https://kodi.wiki/index.php?title=subtitles | Falta. Existe só sincronia legenda×legenda em `src/shared/subtitles/sync.ts` (histograma de início de falas). Sincronia por áudio exigiria ffsubsync/alass instalado; ffmpeg já é usado. | M |
| 3.3 | Ajuste manual de atraso persistente por título | https://kodi.wiki/index.php?title=subtitles | Existe: `player-captions-offset.ts`, `player-captions-offset-store.ts`. | — |
| 3.4 | Idioma preferido lembrado, legenda embutida detectada | — | Existe: `player-captions-prefs.ts`, `embedded-captions.ts`. | — |
| 3.5 | Escolher automaticamente a melhor legenda (idioma + release + sincronia) sem abrir menu | NÃO CONFIRMADO como regra de mercado | Parcial: há decisão em `player-captions.ts` (`decision.id`). Falta um "ok/ruim" que troque de legenda sozinho quando o offset estimado é grande. | P |

## 4. Continuar de onde parou entre dispositivos

| # | Ideia | Fonte | Status no código | Esforço |
|---|---|---|---|---|
| 4.1 | Posição sincronizada com merge e envio com debounce | — | Existe: `playback_positions` (`db/database.ts:97`), `client/player/playback-sync.ts` (push a cada ~12 s), `playback-merge.ts`, `routes/playback.ts`. | — |
| 4.2 | Scrobble/sync com Trakt (histórico e progresso) | Infuse: https://firecore.com/infuse ; Stremio via terceiros: https://github.com/aliyss/trakt-stremio-import (o Stremio não sincroniza nativamente: NÃO CONFIRMADO) | Existe: `providers/trakt/*`, `scrobble/{plex,jellyfin}.ts`. | — |
| 4.3 | Sync entre aparelhos sem servidor próprio: já coberto por `ACCESS_TOKEN` + proxy HTTPS | — | Parcial: `http/access.ts`. Documentar o caminho "um servidor em casa, vários aparelhos" e um QR de pareamento. | P |
| 4.4 | Fila "Continuar assistindo" com remover item | — | Existe: `player/continue-watching.tsx`. Remover da fila: não verifiquei. | P |

## 5. Recomendações personalizadas

| # | Ideia | Fonte | Status no código | Esforço |
|---|---|---|---|---|
| 5.1 | Linhas ranqueadas por perfil; ordem das linhas e dos itens personalizadas | https://help.netflix.com/zh-tm/node/100639 , https://gwern.net/doc/www/netflixtechblog.com/2f5717e8bbdc98d2caf5c7a972359fbb7e7c0b28.html | Parcial: `src/server/recommendations/for-you.ts` (sementes = notas ≥7, via TMDB) e `home/for-you-rail.tsx`. Ordem das linhas é configurável (`home-layout-manager.tsx`), não aprendida. | M |
| 5.2 | Explicar "porque você assistiu X" | Help Center acima | Existe: campo `because` em `ForYouItem`. | — |
| 5.3 | Arte personalizada por contexto (bandit) | https://qconsf.com/sf2018/node/110208.html (slides, 2018) | Falta. Com poucos dados locais o ganho é duvidoso (inferência minha). | G |
| 5.4 | Sinais implícitos além da nota: % assistido, abandono em 10 min, reassistidos | NÃO CONFIRMADO nas fontes lidas | Falta como peso. Dados existem em `playback_positions` (seconds, duration, done). | M |
| 5.5 | "Top 10 de hoje" | NÃO CONFIRMADO | Existe: `home/top-titles-rail.tsx`. | — |

## 6. Perfis de família e controle parental

| # | Ideia | Fonte | Status no código | Esforço |
|---|---|---|---|---|
| 6.1 | Perfis separados (histórico, lista, recomendações) | https://help.netflix.com/en/node/10421 | **Falta.** Grep por profile/perfil/parental/maturity/certification em `src/` só achou Telegram. O banco é de um usuário só (`library_entries`, `playback_positions` sem coluna de perfil). | G (migração de todas as tabelas de dados da pessoa + backup) |
| 6.2 | Classificação etária por perfil e títulos bloqueados | https://help.netflix.com/node/114276 | Falta. Precisa da certificação do TMDB (release_dates/content_ratings): não verifiquei se o provider já lê. | M (depois de 6.1) |
| 6.3 | Perfil Kids com catálogo restrito | https://help.netflix.com/en/node/114275 | Falta. | M |
| 6.4 | PIN de perfil e PIN para criar perfil | https://www.netflix.com/tudum/articles/guide-to-netflix-parental-controls (críticos dizem que crianças escapam do perfil Kids: https://www.howtogeek.com/435304/netflix%E2%80%99s-parental-controls-are-terrible/) | Falta. Hash do PIN só local; SecOps: nunca em log. | M |

## 7. Download / offline

| # | Ideia | Fonte | Status no código | Esforço |
|---|---|---|---|---|
| 7.1 | Smart Downloads: apagar o assistido e baixar o próximo (só em Wi-Fi) | https://help.netflix.com/en/node/122916 , https://about.netflix.com/en/news/downloading-on-netflix-just-got-smarter-1 | Falta. Grep por offline/download só achou OAuth e providers. Há PWA (`src/client/pwa/sw.ts`, `shell-cache.ts`), mas só da casca. | G |
| 7.2 | Guardar torrent/arquivo no disco local para ver sem rede | — | Parcial: `torrent/engine.ts` usa `destroyStoreOnDestroy: true` (apaga ao fechar). Falta modo "manter". | M |
| 7.3 | Cache de metadados e imagens para uso offline do catálogo | https://firecore.com/infuse (só confirma metadados automáticos; offline NÃO CONFIRMADO) | Parcial: shell em cache pelo service worker; imagens do TMDB, não. | P |

## 8. Interface de TV com trailers ao focar

| # | Ideia | Fonte | Status no código | Esforço |
|---|---|---|---|---|
| 8.1 | Prévia em vídeo após alguns segundos de foco, muda por padrão se o som estiver desligado, com opção de desligar | https://techcrunch.com/2016/12/06/netflix-rolls-out-video-previews-worldwide-but-only-on-its-tv-app , https://www.ghacks.net/2019/08/20/here-is-what-you-can-do-against-auto-playing-trailers-on-netflix/ | Falta. Trailer só na página do título (`catalog/title-page-tmdb.tsx` → `player/trailer-embed.tsx`). Cards têm efeito de ponteiro (`ui/card-pointer.ts`, `pointer-fx.ts`), sem vídeo. | M (respeitar `prefers-reduced-motion` e saveData) |
| 8.2 | Modo imersivo ao segurar o botão na prévia (Paramount+) | https://sixcolors.com/post/2026/07/stop-previews-from-autoplaying-on-apple-tv/ (resultado de busca; conteúdo não aberto) | Falta. | P |
| 8.3 | Navegação por controle remoto/teclado (foco espacial) | NÃO CONFIRMADO (sem fonte) | Parcial: `player-keyboard.ts`, `app/` com atalhos; foco espacial em grades não verifiquei. Cast para TV existe (`src/server/cast/*`, `tv-page.ts`). | M |
| 8.4 | Disney+: comportamento de prévia | NÃO CONFIRMADO (nenhuma fonte retornada) | — | — |

## 9. Pular intro/créditos e próximo episódio

| # | Ideia | Fonte | Status no código | Esforço |
|---|---|---|---|---|
| 9.1 | Segmentos de intro/créditos de base pública (IntroDB, AniSkip) | https://forum.jellyfin.org/t-media-segments (Jellyfin: segmentos como metadado, só cliente web) | Existe: `providers/skip-times/{index,parse}.ts`, `client/player/skip-segments.ts`, `use-skip-times.ts`. | — |
| 9.2 | Detecção local quando a base não conhece o episódio: capítulos nomeados ("Chapter Segments") | https://forum.jellyfin.org/t-media-segments | Falta (não vi leitura de capítulos do ffprobe para segmentos). `media/probe-parse.ts` pode já expor capítulos: não verifiquei. | P |
| 9.3 | Detecção por análise do vídeo (Intro Skipper; Plex usa texto, quadros pretos e entropia) | https://github.com/intro-skipper/ , https://support.plex.tv/articles/credits-detection/ (via busca) | Falta. Análise de áudio/quadros com ffmpeg em segundo plano; custo de CPU. | G |
| 9.4 | Botão "Pular" manual × automático, e contagem do "Up Next" configurável (Plex: imediato/5 s) | https://support.plex.tv/articles/skip-content/ | Parcial: contagem fixa `UP_NEXT_SECONDS = 5` (`player-countdown.ts`), cartão em `watch-end-card.tsx`, preferência de auto-play em `episode-play-pref.ts`. Falta pular automaticamente e tempo ajustável. | P |
| 9.5 | Minimizar o vídeo durante os créditos e abrir o "Up Next" | https://forums.plex.tv/t/player-experience/857990 (resultado de busca) | Falta como início antecipado: o cartão aparece no fim do vídeo. Com marca de créditos (9.1) vira P. | P |

## Resumo priorizado (valor × esforço, minha avaliação)

Faltam e valem a pena logo (P/M):
1. 9.4 + 9.5: pular automático, tempo de contagem ajustável, cartão no início dos créditos (P).
2. 2.1: pré-carregar o próximo episódio no torrent (M).
3. 1.1/1.2: busca local FTS5 com prefixo e trigram (M).
4. 3.2: sincronia de legenda por áudio com ffsubsync/alass opcional (M).
5. 8.1: prévia em vídeo ao focar/passar o mouse (M).
6. 9.2: segmentos por capítulos do arquivo (P).
7. 5.4: sinais implícitos nas recomendações (M).

Estruturais (G, exigem decisão de produto): perfis e controle parental (6.1–6.4, todo o modelo de dados), downloads offline (7.1), ABR (2.6), detecção por análise de vídeo (9.3).

Já existem e não precisam de trabalho: sync de posição (4.1), Trakt (4.2), legendas OpenSubtitles/release (3.1), offset manual (3.3), skip-times por base pública (9.1), plano de remux (2.4).
