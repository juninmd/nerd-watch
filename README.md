<div align="center">

# 🍿 nerd-watch

**Controle o que você assistiu, está assistindo e quer assistir — filmes, séries e novelas, em streaming ou não.**

App local que junta catálogo (TMDB), domínio público de graça (Internet Archive, com player embutido
e torrent legal), calendário de lançamentos e progresso "onde parei".

![Bun](https://img.shields.io/badge/Bun-1.3-000?logo=bun&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Hono](https://img.shields.io/badge/Hono-5-E36002?logo=hono&logoColor=white)
![Biome](https://img.shields.io/badge/Biome-lint-60A5FA?logo=biome&logoColor=white)

</div>

---

## 🏆 Por que usar

**Prova primeiro.** Tudo abaixo foi medido em 2026-12-20 no commit `78f6cdd`, salvo onde indicado (saída completa em [docs/evidence/medicoes.txt](docs/evidence/medicoes.txt); comandos para repetir no [AGENTS.md](AGENTS.md#provas-e-como-reproduzir)).

| Medida | Resultado |
|---|---|
| `bun run check` (lint + tipos + testes) | **3351 testes, 0 falhas**, em 8,7 s; lint e `tsc` sem erro |
| Biblioteca com 2000 títulos (`bun run bench`) | lista inteira p50 **7 ms** · filtro por status p50 **1,8 ms** · "próximos episódios" p50 **0,7 ms** · estatísticas do ano p50 **18 ms** · gravar nota/status p50 **0,25 ms** |
| Primeira tela | 19 requisições, **268 kB** trafegados; na revisita, 1 requisição e 0 kB (cache). Medido em 2026-12-22, depois do frontend refeito ([medições](docs/evidence/frontend-2026-12-22/medicoes.txt)) |
| Seus dados | um arquivo SQLite local; nenhum servidor nosso no caminho |

Os números são de um sandbox Linux, sem rede real e com banco fictício: servem para comparar entre commits, não como promessa para a sua máquina.

![Início com destaque da série em andamento e prateleira Continuar](docs/evidence/home-1280.webp)

| Biblioteca | Ficha | Celular (390 px) |
|---|---|---|
| ![Biblioteca com abas por status, filtros e grade](docs/evidence/biblioteca-1280.webp) | ![Ficha de série com arte larga, progresso e lista de episódios](docs/evidence/ficha-1280.webp) | ![Início no celular com barra inferior de cinco destinos](docs/evidence/home-390.webp) |

Capturas do banco de `bun run seed`, sem `TMDB_API_KEY`: por isso os pôsteres são gradientes com iniciais, não capas.

**Entregue nesta rodada** (análise em [docs/propostas/2026-12-20-substituir-netflix](docs/propostas/2026-12-20-substituir-netflix/README.md)):

- **Pular abertura automático** e contagem do próximo episódio ajustável (#351).
- **Botão "Assistir"** onde a ficha já tem player, "Ver fontes" onde não tem, e **setas do teclado** entre os cartões (#354).
- **Prévia muda do trailer** atrás do destaque, só para títulos do TMDB (#355). Não consegui ver a prévia rodando: sem chave TMDB o seed não tem trailer. Consumo de banda e bateria: não medidos.
- **Prateleira "Da sua fila, pra hoje"** (#357): do que está em "quero ver", o que combina com o gosto da biblioteca (nota e abandono por gênero), sem TMDB e sem rede. Visto só com dados de seed: [print](docs/evidence/da-sua-fila-1280.webp).
- **Relatórios da rodada** com crítica, uso real em 390 e 1280 px e revisão adversarial (#356).

**Contra o mercado**, com o que o app **não** faz ainda. A coluna do mercado vem do [discovery](docs/propostas/2026-12-20-substituir-netflix/discovery.md) e da [crítica](docs/propostas/2026-12-20-substituir-netflix/critica.md) (busca na web, páginas não abertas por completo; o que não foi confirmado está marcado lá):

| | nerd-watch | Netflix, Plex, Jellyfin, Stremio |
|---|---|---|
| Servidor | nenhum além do seu computador (Plex e Jellyfin exigem instalar um servidor; Netflix é serviço fechado) | varia, ver ao lado |
| Fontes juntas | torrent que você cola, Telegram, addons do Stremio, Archive.org e Commons, pastas locais, Jellyfin/Plex como fonte | cada um traz o seu catálogo ou a sua biblioteca |
| Posição de reprodução | sincronizada com merge, no seu SQLite, e a mais nova vence mesmo com o relógio de um aparelho errado; Trakt, Jellyfin e Plex entram como entrada | Netflix, Plex e Jellyfin sincronizam pelo servidor deles |
| Legendas | liga sozinha no idioma do aparelho, sincroniza pelas falas do áudio (no aparelho, sem serviço pago), segunda legenda para estudar idiomas, addons + OpenSubtitles por release | Netflix e HBO Max não mostram duas legendas ao mesmo tempo; sincronia pelas falas provada com vídeo de teste num Chrome real, não com filme de verdade |
| Perfis | até 5 pessoas por casa, cada uma com a própria lista, histórico, "continuar assistindo" e sugestões; "Quem está assistindo?" ao abrir | Netflix, Plex e Jellyfin têm perfis |
| Assistir junto | link de convite que abre só o vídeo da sala: play, pausa e pulo de qualquer um valem para todos, com chat ao lado | comparação com o mercado não conferida nesta rodada. Testado com duas telas no mesmo navegador numa bancada, não entre duas casas |
| **Não faz ainda** | controle parental com PIN e classificação indicativa · baixar para ver offline · bitrate adaptativo (HLS) · busca local com FTS5 e dedupe entre fontes · pré-carga do próximo episódio | Netflix, Plex, Jellyfin e Infuse têm download |

Notas de 0 a 10 da própria crítica (julgamento, não métrica): legendas 6, continuar 7, busca 4, playback 4, recomendações 3, offline 1, perfis 0. Quem quer "play e esquece" com perfis e offline hoje ainda está melhor servido pelos grandes; o nerd-watch vale se a sua fila está espalhada por várias fontes e você quer tudo num lugar só seu.

---

## ✨ O que ele faz

| | |
|---|---|
| 🗂️ **Biblioteca** | quero ver / assistindo / assistido / abandonado, nota de 0 a 10, notas livres; abas com contagem, filtro por origem, grade ou lista e ações em lote |
| 🔖 **Onde você parou** | temporada e episódio atual por série, marcado com um clique; na lista de episódios, "Marcar temporada como vista" avança até o último episódio, com Desfazer |
| 🔗 **Links internos** | na versão web, o botão `link` da barra superior copia a URL da tela atual (`#/...`). Na reprodução, no canal e em "Continuar assistindo" o link leva o segundo (`?t=`) e abre o vídeo no ponto salvo. O endereço é o que está na barra: para abrir em outro aparelho use o endereço de rede do servidor (o padrão escuta só em `127.0.0.1`). O desktop embute o cliente e não tem origem web, então os botões de link ficam ocultos |
| ⏭️ **Próximos episódios** | no início, o próximo episódio não visto de cada série em andamento, pela última atividade (carrega até 12; posição de vídeo de canal segue em "Continuar assistindo") |
| 🕘 **Histórico e revisão** | cada mudança de status e de progresso fica registrada (lista recolhível na página do título, no backup também); **Rever** volta um título assistido para "assistindo" e conta as revisões ("Visto N vezes") |
| 🗓️ **Agenda** | próximos episódios e estreias dos títulos que você acompanha, com faixa de 7 dias, filtros por tipo (série, filme, anime) e por onde assistir, e cartões com sinopse, nota e links. O detalhe mostra streaming/cinema/TV, trailer e páginas oficiais (TVmaze, AniList e TMDB com `TMDB_API_KEY`; sem scraping, tudo cacheado e dentro dos limites de cada API) |
| 📊 **Estatísticas** | `/stats` (atalho `g e`): conclusões, tempo assistido estimado, gêneros, notas, dia da semana e maior sequência de dias por ano, mais a fila "quero ver" com data de término no ritmo escolhido. **Mapa de atividade** do ano (um quadrado por dia), **composição da biblioteca** por status e **meta do ano** com anel de progresso e ritmo esperado (a meta fica só no navegador). Na tela inicial, a faixa **Seu ano** resume os números. Tempo usa a duração do catálogo (TMDB, TVmaze, AniList); o que não tem duração fica de fora e é contado. Datas seguem o fuso do navegador. **Compartilhar ano** gera um PNG no próprio navegador, só com totais. API: `GET /api/stats?year=&tz=&hpd=` |
| ⏱️ **Sessão agora** | `/sessao` (aba Sessão): escolha quanto tempo você tem (30 min a 4 h), tipo e gênero; cruza os filmes do "quero ver" com o próximo episódio das séries em andamento, ordena pelo melhor encaixe (duração mais perto do tempo, "no limite", sobra) e conta quem ficou de fora por falta de duração. API: `GET /api/recommendations/session` |
| 🔔 **Avisos de lançamento** | um aviso por lançamento da sua lista, por webhook ou [ntfy](docs/providers/notifications.md) (configurado no `.env`, desligado por padrão); antecedência de 0 a 7 dias |
| 📅 **Assinar a agenda** | feed `.ics` em `/api/calendar.ics` (`?days=`, padrão 60, máx. 365) com os mesmos lançamentos; cada evento tem UID estável, então reassinar não duplica. Botão **Assinar no calendário** copia o link. No detalhe de cada lançamento, **Baixar .ics** salva só aquele evento (`/api/calendar/event.ics`), inclusive estreias descobertas. Só alcança apps que rodam na mesma máquina, porque o servidor escuta em `127.0.0.1` |
| ✨ **Animações** | troca de tela com transição, destaque que troca de arte com esmaecer, zoom curto no pôster ao passar o mouse, confete ao marcar como assistido. Tudo desliga com `prefers-reduced-motion` |
| ⌨️ **Ctrl K** | paleta de comandos (títulos, canais, ações) e atalhos `g`+letra (`?` mostra a lista) |
| 🎬 **Logo do título** | o Início e a ficha mostram o logo da série ou do filme com o nome embaixo (Cinemeta, sem chave); logo preto ou branco é pintado para não sumir no tema. A imagem vem de `images.metahub.space`. Sem logo, fica o nome |
| 🧭 **Navegação e tema** | cinco destinos em texto no topo (Início, Explorar, Biblioteca, Agenda, Canais) e Ajustes no menu da conta; telas irmãs viram abas: Biblioteca (Títulos, Listas, Diário, Estatísticas, Sessão), Explorar (Buscar, Catálogos, Domínio público) e Ajustes (Geral, Conexões, Addons, Credenciais, Dados). Os atalhos `g + letra` e as rotas antigas continuam valendo. No celular os cinco destinos ficam numa barra inferior, ao alcance do polegar. Tema escolhido em Ajustes (ou `v`, que alterna escuro, claro e do sistema); **Sair** só aparece com `ACCESS_TOKEN` |
| 🔌 **Fontes de vídeo** | pasta local, WebDAV, S3, Dropbox, OneDrive, Jellyfin/Emby, Plex, PeerTube, YouTube e Dailymotion (embed), coleções da Internet Archive, listas IPTV (M3U) e torrent: cada pasta/biblioteca vira um canal, com a mesma fila, miniaturas e "continuar assistindo". Ver [Fontes de vídeo](#-fontes-de-vídeo) |
| 📚 **Mais catálogos** | **TVmaze** (séries e datas de episódios no calendário) e **AniList** (anime), sem chave; **Trakt** importa o que você já assistiu (e reimporta sozinho com `TRAKT_AUTO_IMPORT_HOURS`) |
| ☁️ **Progresso no servidor** | "continuar assistindo" também fica no SQLite: sobrevive a limpar o navegador e vai no backup |
| ⏭️ **Pular abertura e créditos** | no player do episódio, botão "Pular abertura/recapitulação/créditos" com marcas na barra e contagem para o próximo episódio nos créditos. Tempos do [IntroDB e do AniSkip](docs/providers/skip-times.md), sem chave. A barra mostra também a que horas o episódio termina |
| 🌙 **Temporizador de sono** | no player (palco ou barra fixa), pausa o vídeo depois de 15, 30, 45, 60 ou 90 minutos; o tempo restante fica na barra e continua correndo entre episódios |
| 🔀 **Fontes no player** | o player do episódio junta as respostas dos addons antes de tocar ("Tocar agora" não espera o mais lento), lembra a fonte por série, troca de fonte pelo menu "Fonte e qualidade" mantendo o segundo e passa sozinho para a próxima quando o navegador não toca a escolhida. "Assistir" da ficha pré-busca as fontes |
| 🏷️ **Selos e spoilers** | pôsteres com nota, "N novos" episódios e carimbo "assistido"; sinopse e imagem dos episódios ainda não vistos ficam borradas até você revelar (ou ligar "Mostrar sinopses futuras"). Séries com mais de 8 temporadas trocam as abas por uma lista |
| 🔁 **Vínculo errado?** | na ficha de um título da biblioteca, troca o título do catálogo ligado; status, nota, histórico e listas vão junto (`POST /api/library/:id/relink`) |
| 🔍 **Busca rápida** | sugestões de títulos enquanto digita (TMDB com chave; sem ela, o Cinemeta oficial do Stremio, sem chave), buscas recentes e resultados que aparecem fonte a fonte (`GET /api/search?source=`, `GET /api/search/suggest`) |
| 🧭 **Catálogos e feed** | em Descobrir, "gerenciar catálogos" ordena e esconde catálogos dos addons e liga "Meu feed", um trilho que mistura todos. Início com destaque rotativo e "Organizar início" para reordenar ou esconder as seções (vale só no navegador) |
| 🛟 **Ajustes e ajuda** | busca dentro dos Ajustes, prévia ao vivo do estilo da legenda, faixa e tela amigável sem internet e **Relatar problema** (abre uma issue no GitHub já preenchida; nada é enviado sozinho) |
| 💡 **Tela ligada** | enquanto um vídeo toca, o app pede ao navegador para não apagar a tela (Wake Lock); pausou ou trocou de aba, libera |
| 🔞 **Filtro adulto** | a busca de domínio público (Internet Archive e Commons) descarta títulos com termos adultos |
| 🏷️ **Tags** | tags livres em cada título (na ficha, separadas por vírgula), filtro por tag na Biblioteca; vão no backup |
| 🙈 **Esconder** | em Ajustes, gêneros que somem das estreias da Agenda e tipos de catálogo que somem de Descobrir; sua lista nunca some |
| ✍️ **Adicionar à mão** | para o que nenhum catálogo acha (curta, festival, vídeo de família): nome, tipo, ano, pôster e sinopse, editáveis na ficha (`POST /api/manual-titles`) |
| 📡 **Scrobble do Jellyfin e do Plex** | terminou no Jellyfin (ou no Plex, com Plex Pass), marca aqui: filme vira "assisti" e série avança o marcador ([docs](docs/providers/scrobble.md)) |
| ✨ **Para você** | trilho no Início com recomendações da TMDB a partir do que você avaliou bem (nota 7+ ou terminou sem nota), sem repetir o que já está na biblioteca; precisa de `TMDB_API_KEY` |
| 🔔 **Chegou no seu streaming** | título da lista "quero ver" que entra num serviço de assinatura da sua região vira aviso (mesmos destinos `NOTIFY_*`; precisa de `TMDB_API_KEY`); a primeira rodada só registra o que já estava lá |
| 📖 **Diário** | cada vez que você terminou um título (revisões contam de novo), por mês, com a nota da hora; a nota dada logo depois vale para a última sessão (`#/diary`) |
| 🔒 **Local-first** | sua lista e seu progresso ficam no `data/nerd-watch.db` (SQLite); consultas ao catálogo e ao Telegram usam os serviços externos correspondentes |

Filmes e séries **protegidos por direitos autorais não são reproduzidos dentro do app** — o app te leva
até o streaming legítimo. Só o acervo de domínio público (já livre de direitos) toca localmente.

O caminho de torrent **do acervo da Internet Archive** continua restrito por construção: ele só abre
torrents derivados de um item da Archive, e os trackers/web seeds declarados dentro do `.torrent` são
conferidos — se algum apontar para fora de `*.archive.org`, o item é recusado. Sem isso, um item
publicado por terceiro faria o servidor local buscar URLs escolhidas por quem publicou.

Há também a fonte **Torrent** (em [Fontes de vídeo](#-fontes-de-vídeo)), que aceita um magnet ou um
`.torrent` que **você** cola. Ela existe por decisão explícita do dono do app: não traz busca, indexador
nem lista de sites, descarta web seeds declarados no arquivo e só mostra o aviso de que você deve
assistir apenas o que tem direito. Desligue com `TORRENT_ENABLED=false`.

---

## 📸 Telas

Capturas da app em execução com o banco fictício criado por `bun run seed`. Nenhum dado pessoal foi usado.

![Página inicial com a faixa "Seu ano", títulos fictícios em andamento e próximos episódios](docs/screenshots/inicio.webp)

| Biblioteca | Agenda |
|---|---|
| ![Biblioteca fictícia com filtros por status e cartões coloridos pelo título](docs/screenshots/biblioteca.webp) | ![Agenda de lançamentos dos títulos fictícios](docs/screenshots/agenda.webp) |

Estatísticas do ano: meta com anel de progresso, composição da biblioteca, mapa de atividade e gráficos por mês,
dia da semana, nota e gênero.

![Estatísticas com meta do ano, composição da biblioteca, mapa de atividade e gráficos](docs/screenshots/estatisticas.webp)

Streaming P2P de um item de domínio público — `House on Haunted Hill` (1959), tocando direto do
torrent da Archive, com escolha do derivado e estatísticas de peer:

| Painel P2P | Tocando do torrent |
|---|---|
| ![Card "assistir por P2P" no detalhe do título](docs/screenshots/p2p-painel.png) | ![Filme tocando via torrent, com 5 peers e 2 MB/s](docs/screenshots/p2p-tocando.png) |

---

## 🚀 Rodando

```bash
bun install
cp .env.example .env      # opcional: adicione TMDB_API_KEY para o catálogo completo

bun run dev                # http://localhost:7799
```

Sem `TMDB_API_KEY` o app funciona normalmente para domínio público, sua lista e calendário — só a busca
por filmes/séries protegidos fica desligada (um aviso aparece na tela inicial). A chave é gratuita:
https://www.themoviedb.org/settings/api.

```bash
bun run seed     # popula data/nerd-watch.db com um catálogo fictício, só para ver a interface
```

### Docker

```bash
docker compose up -d --build     # http://localhost:7799
docker compose logs -f           # acompanha o boot
docker compose down              # para; os dados ficam no volume
```

- **Dados:** o SQLite e os torrents ficam no volume nomeado `nerd-watch-data` (`/app/data` dentro do
  container). `docker compose down -v` apaga tudo.
- **Segredos:** o compose lê `.env` se ele existir (`env_file` opcional), mas a imagem nunca inclui o `.env`
  (ver `.dockerignore`). Atenção: credenciais salvas pela própria UI (Telegram, Drive) são gravadas em
  `/app/.env` **dentro** do container; elas somem se o container for recriado. Para mantê-las, grave no
  `.env` do host e recrie o container com `docker compose up -d`.
- **Rede (modelo de segurança):** o container escuta em `0.0.0.0` só internamente (`HOST=0.0.0.0`), porque
  o port mapping chega pela interface do container. No host a porta é publicada como `127.0.0.1:7799`, então
  só a sua máquina alcança o app. Mesmo se você publicar em outra interface, o servidor recusa `Host` que
  não seja loopback (anti DNS rebinding) e `Origin` de outra origem em métodos que mudam estado (anti CSRF).
  Não remova o `127.0.0.1:` do `ports` sem entender isso.
- **Porta:** se o `.env` define `PORT`, ajuste o mapeamento do compose para a mesma porta.
- **Healthcheck:** a imagem checa `GET /api/health` a cada 30s; `docker compose ps` mostra `healthy`.
- **Usuário:** o processo roda como usuário `app` (não-root); só `/app/data` é gravável.
- Requer Docker Engine com Compose v2.24+ (para `env_file` com `required: false`).

### Instalar como app (PWA)

No Chrome/Edge, abra `http://localhost:7799` e use **Instalar nerd-watch** na barra de endereço. O app
abre em janela própria, sem a barra do navegador.

**No Android (APK):** o app nativo está em [`android/`](android/README.md): uma casca com WebView que abre o seu
servidor (a primeira tela pede o endereço), com tela cheia em paisagem, tela ligada durante o vídeo e download do CSV.
O servidor roda no seu computador ou servidor caseiro (não há servidor dentro do celular), e o celular precisa alcançá-lo
com `ACCESS_TOKEN` (ver [Expondo fora do localhost](#-expondo-fora-do-localhost)). O CI gera o APK de debug como artefato
(workflow *Android*). Sem APK, vale o PWA: no Chrome do Android, **Instalar app** põe o ícone na tela inicial, com
atalhos (Biblioteca, Agenda, Explorar) no toque longo, tela cheia em paisagem e controle pela tela de bloqueio.

**Ver na Smart TV:** botão de transmitir do player.
- *Enviar para a TV*: o servidor acha TVs DLNA na rede dele e toca direto, com o celular virando controle remoto
  (pausa, salto, posição). Exige que o servidor e a TV estejam no mesmo Wi-Fi.
- *QR Code / link*: abre o vídeo no navegador de qualquer TV.
- *App completo na TV*: abra o endereço do servidor na TV e o **modo TV** liga sozinho: letras maiores e tudo pelo controle
  (setas, OK, Voltar, Play/Pause), com o vídeo em tela inteira. Em TVs Samsung, instale a casca de [`tizen/`](tizen/README.md)
  para as setas chegarem ao app. Dá para forçar em **Ajustes → Modo TV** ou com `?tv=1`. Vídeos de embed (YouTube) seguem
  com os controles do próprio site.
- *Espelhar a tela*: em **Smart View / Transmitir tela** do Android, a tela cheia em paisagem ocupa a TV inteira.

- O service worker (`/sw.js`) guarda **só a casca** (HTML, JS, CSS e ícones). Ele é registrado apenas em
  contexto seguro (`localhost`, ou https), que é onde o browser o aceita.
- Estratégia rede primeiro: com internet, a casca vem sempre atualizada; sem internet, a última versão
  baixada abre. O cache é `nerd-watch-shell-<versão>`, e versões antigas são apagadas no `activate`.
- **Nunca** entram no cache: `/api/*`, vídeo/áudio/legenda e qualquer requisição com `Range`. Lista, progresso,
  catálogo e reprodução continuam exigindo o servidor no ar; o offline vale só para a interface.
- Ícone: `src/client/pwa/icon.svg` (SVG, sem PNG). Alguns sistemas (iOS, por exemplo) pedem um
  `apple-touch-icon` em PNG, que ainda não existe aqui.

### App desktop (Tauri)

`src-tauri/` é um shell fino. O cliente vai **embutido** (`frontendDist: ../public`), como no
canto-widget: a janela abre em `tauri://localhost` e não existe página servida por HTTP. O backend
é o mesmo Hono de sempre (`src/server/app.ts`), rodando como worker do sidecar e respondendo por
IPC (`api_request`); só o streaming de bytes (vídeo, imagem, legenda, torrent) usa um loopback
interno, porque `<video>`/`Range` não cabem no IPC. Links externos abrem no navegador do sistema.

```bash
bun run desktop:dev     # compila cliente + sidecar e abre a janela
bun run desktop:build   # instalador NSIS assinado
```

- O servidor vira **um executável** (`src-tauri/binaries/nerd-watch-server-<triplo>.exe`) via
  `bun build --compile`: o app instalado não usa `node_modules` nem precisa de Bun no PATH.
  Arquitetura e limites: [ADR 0006](docs/adr/0006-desktop-ipc-frontend-embutido.md) e
  [ADR 0005](docs/adr/0005-desktop-sidecar.md).
- Dev (sem instalar) continua rodando `bun src/server/index.ts` do repositório; `NERD_WATCH_DIR`
  força esse modo e `bun run dev` mantém o app web igual.
- Saída do servidor no app empacotado: `.cache/desktop.log` na pasta de instalação.
- Fechar a janela derruba o worker.
- Dados do usuário (SQLite e torrents) ficam em `%LOCALAPPDATA%`, fora do que o update substitui.
- `desktop:build` assina o artefato de update: defina `TAURI_SIGNING_PRIVATE_KEY` e
  `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` (a chave fica em `~/.tauri/`, nunca no repositório).

### Auto-update e releases

O app instalado checa `releases/latest/download/latest.json` no boot e, se houver versão nova
assinada, mostra um diálogo com a versão disponível e a instalada — baixar e reiniciar só acontece
se a pessoa aceitar; "Depois" mantém a versão atual até o próximo boot (o servidor Bun é derrubado
antes de instalar). Erro de rede só aparece em
`.cache/desktop.log` - o app segue na versão atual. Regras e limites: [ADR 0004](docs/adr/0004-auto-update-tauri.md).

Quem publica é o workflow [`.github/workflows/release.yml`](.github/workflows/release.yml), sem
versão digitada à mão: **commit convencional em `main`** define o bump.

| Commit | Versão |
|---|---|
| `feat: ...` | minor |
| `fix:` / `perf:` / `refactor:` | patch |
| `feat!:` / `BREAKING CHANGE:` | major |
| `docs:` / `chore:` / `test:` / `ci:` / `Merge ...` | nada é publicado |
| título fora do padrão convencional (squash) | patch |

`bun run scripts/next-version.ts` mostra o que sairia; `workflow_dispatch` aceita `bump` forçado
(`patch`/`minor`/`major`) para o primeiro release ou um hotfix.

### Como roda

O mapa das pastas e as receitas de "onde ponho isso" estão em [ARCHITECTURE.md](ARCHITECTURE.md).

```
Hono (Bun) — server local, só escuta em 127.0.0.1
  ├─ front  → public/  (bundle Bun: um chunk por tela, CSS único, /assets/* com hash e brotli)
  ├─ SQLite → data/nerd-watch.db (sua lista, progresso, cache de episódios)
  ├─ torrents → .cache/torrents (engine WebTorrent em processo: acervo do Archive, o que você colar em Conexões e streams P2P de addons)
  └─ providers → TMDB (com chave) + Internet Archive (sem chave) + Telegram (opcional) + Google Drive (opcional)
                 + legendas via addons do protocolo Stremio (sem chave)
```

### Legendas

A busca usa o **protocolo de addons do Stremio**, que é a parte reaproveitável daquele app: o addon
publica um `/manifest.json` e responde `GET {base}/subtitles/{movie|series}/{id}.json`. Um único
adaptador, em `providers/subtitles/stremio-addon.ts`, dá acesso a várias fontes sem scraper próprio.

O padrão é o addon oficial `https://opensubtitles-v3.strem.io` e **não exige chave nem cadastro** —
a `OPENSUBTITLES_API_KEY` virou opcional e só soma como segunda fonte. Para acrescentar outra fonte,
basta apontar `SUBTITLE_ADDONS` para ela.

Duas coisas que valem saber:

- O protocolo só responde por **id do IMDb** (`idPrefixes: ["tt"]`). Quando a página já sabe o IMDb
  (séries da TVmaze, itens de addon), o player e o painel mandam esse id direto; senão a busca traduz
  o id da TMDB (`tmdbExternalIds`, que precisa de `TMDB_API_KEY`). Sem nenhum dos dois, o menu avisa
  "Não achamos o IMDb deste título".
- O download passa por um **proxy do próprio app** (`/api/subtitles/file`). O cliente manda fonte +
  id, nunca a URL de destino: o servidor reencontra a legenda numa busca cacheada e só fala com
  hosts que estão em `SUBTITLE_ADDONS`. Sem isso o endpoint seria um proxy aberto.

**Release certo:** quando o stream informa o nome do arquivo (`behaviorHints.filename`) e o tamanho (`videoSize`), a busca manda os dois ao addon (`/subtitles/{tipo}/{id}/filename=…&videoSize=….json`, extras do protocolo) e põe antes, dentro de cada idioma, a legenda cujo release se parece com o arquivo (1080p, BluRay, grupo). O `videoHash` ainda não é enviado.

**Alinhar por outra legenda:** no menu de legendas, "Alinhar pelos tempos de…" compara quando cada fala começa na legenda em exibição e na escolhida como referência (por exemplo a que o próprio stream publica) e aplica o deslocamento que mais as faz coincidir (janela de ±60 s). Sem concordância clara, recusa e mantém como está. Não usa o áudio.

**Legenda automática:** sem idioma escolhido, a legenda liga sozinha no idioma do aparelho (`pt-BR` busca brasileira primeiro e aceita a de Portugal se não houver). Quem desliga pelo menu ou pela tecla `c` não a vê voltar sozinha (`nw.captions.auto`).

**Sincronia pelas falas:** com a legenda na tela, o player ouve o áudio do próprio vídeo (`captureStream`, que copia o som sem desviá-lo) e mede a energia na faixa da voz a cada 100 ms. Depois de 60 s ouvidos, compara quando há voz com quando a legenda mostra texto e procura o deslocamento de até ±30 s que mais os faz coincidir. Só aplica quando dois palpites seguidos concordam e as duas metades do que foi ouvido apontam o mesmo lugar; legenda de outro corte não vira ajuste (desiste após 15 min). Mexer no atraso à mão para a sincronia neste vídeo. Roda no aparelho, sem serviço externo; funciona em navegadores Chromium (no Firefox e no Safari o menu avisa que não dá). Interruptor "Sincronizar pelas falas" no menu (`nw.captions.speech`).

**Segunda legenda:** no menu, "Segunda legenda (para estudar idiomas)" mostra outra legenda ao mesmo tempo, menor e em azul-claro acima da principal, alinhada a ela pelos tempos das falas. O idioma fica guardado (`nw.captions.second`) e volta no próximo vídeo.

**Sincronia manual:** no player, `[` e `]` (ou `z` e `x`) adiantam e atrasam a legenda em 0,1 s; `{` e `}` em 0,5 s. O ajuste fica guardado no navegador por título e episódio (`nw.captions.offsets`, até 200 itens) e volta sozinho na próxima vez.

A busca de legenda usa só `subtitles`; a tela **Addons** (abaixo) é que expõe `catalog`, `meta` e
`stream` — nada é instalado nem descoberto sozinho, e o app não indexa catálogo nenhum.

O servidor valida `Host` (bloqueia DNS rebinding) e `Origin` em métodos que mudam estado (bloqueia CSRF),
no mesmo padrão de segurança usado no manga-lens.

### Perfis da casa

Cada pessoa da casa tem o próprio perfil: a lista (status, nota, onde parou), o histórico, o "continuar assistindo"
e as sugestões "porque você curtiu" são só dela. O catálogo, as fontes, os canais, as listas compartilhadas e as
visões salvas continuam sendo da casa toda.

- **Criar e trocar:** pelo avatar no canto da barra superior ("Adicionar perfil", depois "Gerenciar perfis").
  Com mais de um perfil, o app pergunta "Quem está assistindo?" uma vez por sessão do navegador.
- **O que já existia** fica no perfil principal, que não pode ser apagado. Apagar outro perfil leva junto a lista,
  o histórico e as posições dele.
- **Como funciona:** o aparelho guarda o perfil escolhido e manda o cabeçalho `X-NW-Profile` em toda chamada
  `/api`. Sem cabeçalho (app antigo, calendário assinado, webhook do Plex/Jellyfin) vale o principal. Perfil apagado
  em outro aparelho volta este para o principal, sem gravar nada no perfil errado.
- **Fica com o perfil principal:** a conta do Trakt (importar, exportar e a importação automática) e o que chega
  pelos webhooks do Plex e do Jellyfin. Os avisos de episódio novo cobrem as séries de todos os perfis.
- **Agenda no calendário:** o link de assinatura copiado na Agenda leva o perfil (`?profile=`), então cada pessoa
  assina a própria.
- **Backup** leva a casa inteira, com os perfis (até 5 somando os que já existem).
- **Perfil infantil:** marque "Infantil" em Gerenciar perfis. A busca desse perfil mostra só o que a TMDB ou a
  TVmaze marcam como família ou infantil (terror, crime, suspense e guerra saem mesmo assim), deixa de fora as fontes
  sem gênero (AniList, Internet Archive, addons) e não sugere nomes enquanto se digita. O principal não pode ser
  infantil. Ainda não filtra Explorar, os catálogos dos addons nem a tela inicial.
- **Não é login:** quem abre o app escolhe o perfil, sem senha, como na TV da sala. Classificação indicativa ficou
  de fora: as fontes abertas não trazem classificação confiável.

### Assistir junto

Assista o mesmo vídeo com um amigo em outra casa, no mesmo ponto, com chat ao lado.

- **Abrir:** no player, o botão de duas pessoas ("Assistir junto") pede o seu nome e gera o convite. "Copiar
  convite" copia o link para mandar por mensagem.
- **Quem recebe** abre o link, digita o nome e entra. Ele vê **só aquele vídeo e o chat**: a biblioteca, as fontes
  e o resto do app continuam fechados para ele. O convite vale enquanto a sessão estiver aberta.
- **Sincronia:** play, pausa, pulo e velocidade de qualquer pessoa valem para todos, e o chat avisa quem fez
  ("Beto pausou"). Quem entra no meio cai no ponto em que a sala está. Na bancada, os dois vídeos ficaram a menos
  de 0,2 s um do outro.
- **Acaba quando** você encerra, troca de vídeo ou fecha o app; também quando o seu aparelho fica 10 min sem falar
  com o servidor, depois de 30 min parada ou com 8 h aberta. Quem entrou e some por 2 min sai da lista (recarregar a
  página mantém a pessoa na sala). Até 3 sessões ao mesmo tempo, 8 pessoas por sessão, nomes diferentes.
- **Que vídeos dá para chamar alguém:** torrent, Telegram, pasta local e Drive (inclusive convertidos pelo ffmpeg) e
  vídeos https de outros sites. Se o link https é de um serviço com a sua conta (debrid, por exemplo), quem entrar
  recebe esse link; o app avisa antes de abrir a sessão.
- **Precisa do acesso remoto ligado** (`ACCESS_TOKEN` e HTTPS, ver [Expondo fora do localhost](#-expondo-fora-do-localhost)):
  o amigo precisa alcançar o seu servidor. Em `localhost` o app avisa que o link só funciona neste aparelho.
- **Como funciona:** a sala vive na memória do servidor (reiniciar encerra todas). O segredo do convite fica
  depois do `#` do link, que não vai para logs. Ao entrar, o convidado ganha um cookie que só abre o caminho exato
  do vídeo da sala (só rotas que entregam vídeo entram na lista, nunca backup ou biblioteca), e uma chave que só
  serve para aquela sala. Cada aparelho pergunta ao servidor a cada segundo
  o que mudou (sem WebSocket, porque o app desktop fala com o servidor por IPC).

Não funciona ainda:

- Vídeos HLS, players embutidos (YouTube e afins) e arquivos que só existem neste aparelho.
- Abrir a sessão pelo **app desktop**: o convidado não alcança o servidor embutido. Abra pelo navegador.
- O convidado não recebe as legendas do anfitrião.
- Ninguém espera quem está carregando: se a internet de um engasgar, ele é puxado de volta para o ponto da sala.

### Telegram: credenciais e login

Canais em modo **público** funcionam sem nada. Para o modo **conta pessoal** (sem o teto de 20 MB por vídeo
da Bot API) o Telegram exige um `api_id` e um `api_hash`, que **você** gera uma vez:

1. Abra https://my.telegram.org e entre com o telefone da sua conta (o Telegram manda um código para o app).
2. Clique em **API development tools** e crie um app. O formulário pede título e nome curto; os demais
   campos são opcionais. Ao salvar, a página mostra o `api_id` (número) e o `api_hash` (32 caracteres).
3. No app, abra **Conexões → Telegram**, cole os dois valores e clique em **Salvar e continuar**.
4. Clique em **Entrar com QR code**. No celular: **Ajustes → Dispositivos → Conectar dispositivo** e aponte
   para o QR. Se a conta tem verificação em duas etapas, digite a senha quando o app pedir.
5. Pronto: adicione canais em **Canais** e escolha o modo "conta pessoal". **Encerrar sessão**, em Conexões,
   desloga também no Telegram.

Sem a interface, dá para preencher `TELEGRAM_API_ID` e `TELEGRAM_API_HASH` no `.env` e rodar
`bun run telegram:login` (o login por terminal grava `TELEGRAM_SESSION` do mesmo jeito).

- Os três valores ficam só no `.env` da sua máquina e nunca voltam para o navegador. Trate o `api_hash` e a
  `TELEGRAM_SESSION` como senha: a sessão dá acesso completo à conta.
- **Gere o seu próprio `api_id`/`api_hash` e não reutilize o de outra pessoa.** O par identifica o *seu* app
  no Telegram; compartilhá-lo expõe um segredo e junta os limites de uso de todo mundo no mesmo app.
- O app guarda **uma** conta por instância. Para duas pessoas, cada uma roda a própria cópia, com `.env`,
  `PORT` e `DB_PATH` próprios; um segundo login na mesma instância substitui a sessão anterior.
- "O Telegram recusou o api_id/api_hash" na tela de login significa valor errado: confira em
  https://my.telegram.org/apps e use **Corrigir credenciais**.
- **Canais e grupos privados** (sem @usuário) só funcionam no modo **conta pessoal**, e a conta precisa
  participar deles. Em **Canais**, cole o link de qualquer mensagem (ex.: `https://t.me/c/2675951342/7`, vale
  também com tópico) ou o id, ou abra **meus canais**: a lista traz canais e supergrupos, públicos e privados.
  O app guarda o canal como `c/<id>` e mostra o nome real. Grupos antigos (os que ainda não viraram
  supergrupo) não têm esse link e ficam de fora. Links de convite (`t.me/+…`) não servem: entre no canal pelo
  Telegram primeiro.
- **Histórico e busca:** ao importar, o app traz os 100 vídeos mais recentes (na prévia pública, a página que o t.me mostra). Ao abrir
  a página do canal, o app lê sozinho as páginas mais antigas, uma por vez e com pausa entre elas, até o começo do
  histórico ("Carregando… 340 vídeos"); a lista já funciona enquanto isso, e **pausar carregamento** para. Cada página
  fica guardada no banco: sair no meio continua de onde parou na próxima visita, e um canal completo não pede nada de
  novo ao Telegram (o **Atualizar** só traz o que é mais novo). Se o Telegram pedir espera (FLOOD_WAIT), o app espera
  sozinho até 2 min; acima disso para e diz quanto falta. Ordem (nome, episódios, duração…), busca e filtros valem
  para o canal inteiro (sem diferenciar maiúsculas nem acentos); com o canal pela metade, **buscar “…” no Telegram**
  procura no canal inteiro e acrescenta os achados à lista, no lugar certo pela data. Vale para conta pessoal e canal público; o modo bot só recebe o que for postado dali em diante.
- O **modo bot** é opcional: crie um bot com o @BotFather, cole o token em **Conexões → Telegram → Modo bot**
  e adicione o bot como admin do canal. Ele só vê posts de depois que foi adicionado.

---

## 🌐 Expondo fora do localhost

Por padrão o nerd-watch só aceita requisições de `localhost`. Sem configurar nada, nada disso se aplica. Para
usar de outro aparelho ou de fora da sua rede, ligue o acesso por token:

1. Gere um token com pelo menos 16 caracteres (ex.: `openssl rand -base64 32`) e grave no `.env`:
   `ACCESS_TOKEN=<valor gerado>`. Um valor curto impede o app de subir, com uma mensagem clara (sem mostrar o valor).
2. Ponha um **proxy reverso com HTTPS** na frente (Caddy, nginx, Traefik ou um túnel com TLS) apontando para
   `127.0.0.1:7799`. O servidor continua escutando só em loopback. O proxy precisa repassar o `Host` original
   (nginx: `proxy_set_header Host $host;`): com outro `Host` o CSRF barra o login.
3. Só se esse proxy for o único caminho até o app, defina `ACCESS_TRUST_PROXY=true`. Ele faz o cookie sair com
   `Secure` quando o proxy informa `X-Forwarded-Proto: https`.

> ⚠️ **Use HTTPS, sem exceção.** O token viaja no formulário de login e o cookie de sessão viaja em toda
> requisição. Em HTTP puro, quem estiver no caminho (Wi-Fi público, roteador comprometido) lê os dois e assume
> sua sessão. O app não tem TLS próprio: o HTTPS é responsabilidade do proxy.

Como funciona, com `ACCESS_TOKEN` definido:

- Sem credencial, toda rota `/api/*` responde 401. A allowlist pública é só o front estático, `/login`,
  `/logout` e `GET /api/health` (que devolve apenas flags de ligado/desligado).
- Exceção do [Assistir junto](#assistir-junto): com o segredo do convite, o convidado entra na sala e recebe uma
  chave e um cookie que abrem só as rotas daquela sala e o caminho exato do vídeo dela. Nada mais do `/api`.
- No navegador, `/login` recebe o token uma vez e grava um cookie `HttpOnly; SameSite=Strict; Path=/`. O valor do
  cookie é um HMAC derivado do token, não o token. Nada vai para o `localStorage`. O `<video>` e os pedidos de
  `Range` (streaming) usam o mesmo cookie.
- Scripts mandam `Authorization: Bearer <token>`.
- Uma chamada `/api` que volta 401 no navegador leva para `/login`.
- Tentativas falhas (formulário ou Bearer) são limitadas a 10 a cada 15 minutos, por processo. Durante o bloqueio
  nenhuma credencial nova entra, mas a sessão já aberta continua valendo.
- Origin == Host continua barrando CSRF em métodos que mudam estado.
- `POST /logout` invalida a sessão no servidor. Reiniciar o processo também invalida todas as sessões, e trocar o
  `ACCESS_TOKEN` derruba quem estiver logado.

Limites conhecidos:

- Login OAuth de Conexões (Google Drive e fontes OAuth) usa redirect para `127.0.0.1`: não completa pelo acesso
  remoto. Conecte essas contas direto no servidor, em localhost, antes de expor.
- O cookie é `SameSite=Strict`: um link aberto a partir de outro site (e-mail, mensagem) pede o login de novo na
  primeira vez. É o preço da proteção contra CSRF.
- O limite de tentativas é global ao processo: alguém que erra a senha de propósito pode travar o login por
  15 minutos. Reiniciar o processo limpa o bloqueio.
- Não há TLS, proxy nem navegador reais exercitados nesta versão: os testes cobrem o servidor em memória
  (`tests/server/access-*.test.ts`). Valide o seu proxy antes de confiar nele.

## ✅ Verificação

```bash
bun run check   # lint (biome) + typecheck (tsc) + testes (bun test)
bun run smoke   # sobe o server numa porta e num banco temporários e confere as rotas principais
bun run bench   # latência das rotas e peso da casca num banco temporário (ver "Desempenho")
```

Com o servidor rodando em outra aba, a PoC do streaming por torrent confere de ponta a ponta
(abertura, escolha do arquivo, `206` com `Content-Range`, seek e o recorte de segurança):

```bash
bun run poc:torrent                        # usa Sita_Sings_the_Blues (domínio público)
bun run poc:torrent -- house_on_haunted_hill_ipod
```

E a das legendas, que confere o caminho sem chave nenhuma contra o addon real:

```bash
bun run poc:subtitles                      # usa tt0111161 (filme)
bun run poc:subtitles -- tt0944947 tv      # série
```

---

## ⚡ Desempenho

`bun run bench` sobe o servidor real num banco temporário com 2000 títulos (40 mil episódios) e mede por HTTP,
então roda igual em qualquer commit. Os números abaixo comparam o commit anterior à reorganização com o atual,
na mesma máquina (p50 de 200 rodadas por rota):

| Medida | Antes | Depois |
|---|---|---|
| Casca, 1ª visita (HTML + CSS + JS da tela inicial) | 20 requisições, 315,9 kB | 7 requisições, 44,4 kB |
| Casca, revisita | 20 requisições, 315,9 kB | 1 requisição (304), 0 kB |
| `GET /api/calendar` | 37,5 ms | 6,6 ms |
| `GET /api/stats` | 29,1 ms | 16,5 ms |
| `GET /api/library` (2000 itens, 913 kB) | 7,1 ms | 6,9 ms |

No navegador (Chromium, rede limitada a 9 Mbps com 40 ms de latência, mediana de 5 execuções):

| Medida | Antes | Depois |
|---|---|---|
| Primeira pintura (FCP), 1ª visita | 468 ms | 176 ms |
| Primeira pintura (FCP), revisita | 488 ms | 140 ms |
| Requisições até a primeira pintura | 20 | 3 |
| Biblioteca com 2000 títulos pronta | 1701 ms | 1284 ms |
| Imagens pedidas ao abrir a biblioteca | 2561 | 142 |

O que mudou está em [ARCHITECTURE.md](ARCHITECTURE.md#desempenho-o-que-sustenta-os-números). Para repetir:
`bun run bench` (opções: `--titles N`, `--rounds N`, `--json arquivo`, `--keep` para manter o banco).

## 🔌 Fontes de vídeo

Cada fonte é configurada em **Conexões** (ou no `.env`) e adicionada em **Canais**. Segredos ficam só no
`.env` (modo 0600) e nunca voltam para o navegador; a reprodução passa por um proxy no servidor.

| Fonte | Precisa de | Detalhes |
|---|---|---|
| Google Drive | OAuth (client ID/secret próprios) | [ADR](docs/adr/0001-google-drive-como-fonte.md) |
| Pasta local | `LOCAL_MEDIA_DIRS` no `.env` (somente leitura pela UI) | [docs](docs/providers/local.md) |
| WebDAV (Nextcloud, NAS) | URL, usuário e senha | [docs](docs/providers/webdav.md) |
| S3 compatível (AWS, MinIO, B2, R2) | endpoint, região, chaves | [docs](docs/providers/s3.md) |
| Dropbox | app key (OAuth PKCE, sem secret) | [docs](docs/providers/dropbox.md) |
| OneDrive pessoal | Application ID (OAuth PKCE, sem secret) | [docs](docs/providers/onedrive.md) |
| Jellyfin / Emby | URL e chave de API | [docs](docs/providers/jellyfin.md) |
| Plex | URL e token | [docs](docs/providers/plex.md) |
| PeerTube | nada | [docs](docs/providers/peertube.md) |
| YouTube (só embed) | nada | [docs](docs/providers/youtube.md) |
| Dailymotion (só embed) | nada | [docs](docs/providers/dailymotion.md) |
| IPTV (lista M3U que você cola; HLS ao vivo) | nada | [docs](docs/providers/iptv.md) |
| Internet Archive (coleção) | nada | [docs](docs/providers/archive-collection.md) |
| Domínio público (Archive + Wikimedia Commons + NASA + PeerTube com licença CC) | nada | [docs](docs/providers/public-domain.md) |
| Addons do Stremio | link do manifest (colado por você, ou `ADDON_MANIFEST_URLS`) | [docs](docs/providers/stremio-addons.md) |
| Torrent (magnet / `.torrent` colado) | nada | [docs](docs/providers/torrent.md) |

Catálogos e sincronização: [TVmaze](docs/providers/tvmaze.md), [AniList](docs/providers/anilist.md),
[Trakt](docs/providers/trakt.md), [scrobble do Jellyfin](docs/providers/scrobble.md) e [progresso no servidor](docs/providers/progress-sync.md).

**Formatos que o navegador não toca (MKV, AVI, MOV, TS, WMV, FLV, MPEG) em pasta local:** com o ffmpeg instalado
(ou `FFMPEG_PATH`), o app copia o vídeo para MP4 quando ele já é H.264 (remux, sem perda) ou transcodifica para H.264
em tempo real quando não é (HEVC, 10 bits, MPEG-4, entrelaçado). Sem ffmpeg, esses arquivos continuam sem tocar e a
tela mostra o motivo. O selo no vídeo indica o caminho usado. Variáveis, limites e segurança em
[docs/transcoding.md](docs/transcoding.md); decisão em [ADR 0002](docs/adr/0002-conversao-com-ffmpeg.md).

> **Honestidade sobre o que foi testado:** pasta local, PeerTube, YouTube, TVmaze e AniList foram
> exercitados contra o serviço real. Google Drive, WebDAV, S3, Dropbox, OneDrive, Jellyfin, Plex e Trakt
> só contra serviços simulados e a documentação oficial — exigem conta/servidor, então o primeiro uso
> real é a validação. Cada doc lista o que não foi confirmado.
> **Torrent** tem importação por `.torrent` verificada de verdade, mas a reprodução ponta a ponta não foi
> provada: itens que dependem de *web seeds* (comum na Internet Archive) não tocam por esta fonte porque
> ela descarta web seeds de propósito — veja [a doc](docs/providers/torrent.md).

---

## 📥 Biblioteca em planilha (CSV e MyAnimeList)

Em **Conexões → Biblioteca em planilha**: baixe sua lista como CSV (abre no Excel e no Sheets) ou importe um CSV
deste formato. Dá também para importar o XML exportado do MyAnimeList.

- **Exportar:** `GET /api/library/export.csv`. Título, ano, tipo, status, nota, temporada e episódio atuais,
  notas, `tmdb_id`, data de inclusão, listas e a origem (`source`, `source_id`). Células que viram fórmula na planilha recebem um apóstrofo.
- **Importar CSV:** `POST /api/library/import.csv`. Idempotente: reimportar o mesmo arquivo não duplica nada, e
  cada linha ruim vem no relatório com o número da linha. Teto de 1 MiB e 2000 linhas.
- **Importar MyAnimeList:** `POST /api/library/import.mal`. Lê o status e a nota e casa cada id do MAL com o anime
  do AniList (consulta online por `idMal`, em lotes de 50 e dentro do limite de 30/min). O título é criado no
  catálogo na hora. O que o AniList não reconhece fica em "sem correspondência"; falha parcial da consulta é
  avisada e vale tentar de novo. Não há chute por nome ([ADR 0010](docs/adr/0010-importar-mal-por-idmal.md)).

Formato, regras de casamento, mapeamento de status e o que não foi provado: [docs/providers/importers.md](docs/providers/importers.md).


---

## Limites conhecidos

- **Desktop via Tauri** em `src-tauri/`: o cliente React vai embutido (`frontendDist: ../public`), o
  servidor Bun roda como sidecar e as chamadas `/api/*` passam por IPC (`api_request`); só o streaming de
  bytes (vídeo, imagem, legenda, torrent) usa o loopback interno. Detalhes em
  [ADR 0005](docs/adr/0005-desktop-sidecar.md) e [ADR 0006](docs/adr/0006-desktop-ipc-frontend-embutido.md).
- **Metadados da TMDB atualizados em background, não em tempo real.** Só entram no refresh automático os
  títulos em "Quero ver" ou "Assistindo": série em exibição a cada 24 h, série encerrada a cada 30 dias, filme só
  até lançar. Cada rodada (10 min) atualiza no máximo 5 títulos e para ao primeiro erro 429/5xx da TMDB. Sem
  `TMDB_API_KEY` o refresh não roda. O botão "Atualizar metadados" na página do título força uma atualização
  (uma a cada 60 s por título, mesmo se a tentativa falhar). A atualização busca direto na TMDB, mas a lista de
  temporadas que a página mostra ainda vem do cache em memória (até 60 min); a Agenda já usa o dado novo.
  Status, nota, anotações e progresso nunca são alterados pelo refresh.
- **Domínio público limitado a uma lista fechada de fontes** (coleções curadas e de licença marcada da Internet
  Archive, mais a Wikimedia Commons e a API da NASA) — cada uma publica a licença dos itens; ver
  [docs](docs/providers/public-domain.md).
- **O torrent começa pelo derivado mais leve** (`_512kb`/`small`) para o vídeo abrir rápido, não pela
  melhor qualidade — o seletor na tela deixa você trocar para `large`/`1080p` a qualquer momento.
- **Só MP4/WebM tocam no navegador.** Itens da Archive que só têm `.ogv`/`.avi`/`.mkv` aparecem sem o
  player P2P (o download do torrent continua lá). Em **pasta local**, MKV/AVI/MOV/TS/WMV/FLV/MPEG são convertidos
  com ffmpeg, se ele estiver instalado ([docs/transcoding.md](docs/transcoding.md)).
- **O torrent baixa adiantado enquanto está aberto.** É o comportamento do engine (medido: ~50 MB em
  20s mesmo sem nenhuma leitura), e é o mesmo de qualquer cliente P2P com buffer. O consumo é
  limitado por três coisas: fechar o painel, sair da tela, e o sweeper que derruba o torrent sem
  leitura por `TORRENT_IDLE_MINUTES` (padrão 10) — aí o disco é liberado.

## Licença

Apache License 2.0. Veja [LICENSE](LICENSE) e [NOTICE](NOTICE).
