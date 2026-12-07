# Rodada 3: itens pendentes e mais melhorias, só com dados e fluxos reais (2026-12-06)

**Sem mock.** Servidor local com banco vazio, `bun run build:client` real, e fluxos feitos por cliques reais no Playwright:
- Cinemeta instalado pelo botão do app; títulos adicionados pela busca (TVmaze: Breaking Bad, The Wire, Severance, Dark, Fargo);
- marcador de episódio gravado pelo botão "Marcar visto até T3 · E05" da ficha de Breaking Bad (TVmaze);
- vídeo real de domínio público do Internet Archive ("Duck and Cover", 1951, Ogg Video) tocando no player;
- carregamento real do player: rede estrangulada pelo próprio Chromium (CDP, latência 1,5 s e 20 kB/s) e salto para 80% do vídeo, o que dispara `seeking`/`waiting` de verdade.
- "Antes" = `origin/main` num segundo servidor; "depois" = este branch. Mesmos dados, mesmos cliques.

## Implementado
| Item | O que muda | Prova |
|---|---|---|
| Dedupe de busca | O mesmo título vindo de TVmaze e AniList aparece uma vez (nome sem acento/pontuação + ano + tipo; sem ano ou do Archive nunca funde) | Busca "rick and morty the anime": antes 2 cartões "Rick and Morty: The Anime" (TVmaze e AniList), depois 1 |
| Foco/rótulo do "adicionar" | Botão usa `aria-disabled` (o foco não cai no body) e o rótulo traz o ano ("Adicionar Breaking Bad (2008)…") | rótulos lidos do DOM real no fluxo de adicionar |
| Progresso por temporada | Cartão "Temporadas" mostra vistos/total por temporada (T1 7/7, T2 13/13, T3 5/13) e a barra passa a ser o progresso; sem marcador, segue a barra de tamanho. Corrige também o cartão, que empilhava o rótulo sobre a barra | Breaking Bad real, marcador em T3·E05 |
| Ordenação por coluna | Lista da Biblioteca ordena por Título, Status e Nota (`aria-sort` real) | cabeçalhos lidos do DOM: `Título:ascending` |
| Player: carregando | A barra reage a `waiting`/`stalled`/`seeking`/`canplay`/`playing`; a barra minimizada mostra o botão em pulso, `aria-busy` e dica "Carregando…" | vídeo real do Archive com rede estrangulada: `readyState 1, seeking true, aria-busy true`; antes `aria-busy` ausente |
| Player: PiP minimizado | Botão "Imagem sobre imagem" na barra minimizada (≥ 880 px; some no celular como os demais extras) | 1 botão no desktop, antes 0 |

## Não provado ou não feito
- **Picture-in-picture em si** (a janela flutuante) não é testável em Chromium headless: o botão aparece e chama a API, mas não vi a janela.
- O **pulso** do botão carregando é animação; o print é estático, a prova é o estado do DOM.
- Cinemeta aparece na busca com os mesmos títulos que o catálogo (ex.: "Rick and Morty: The Anime" via addon). Não deduplico addon x catálogo: as rotas e o que abrem são diferentes.
- Sem TMDB, Telegram com credenciais, Drive, Trakt ou torrent P2P: nada disso foi exercitado.
- Sem Lighthouse. Wikimedia Commons respondeu "indisponível" no sandbox.
