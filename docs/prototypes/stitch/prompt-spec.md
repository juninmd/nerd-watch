# Nerd Watch — Stitch prompt spec

## Global

Nerd Watch is a dark, cinematic, local-first streaming app for movies, series and public-domain media. The interface uses a deep near-black canvas (#0e0b14), raised surfaces (#171223 and #221a30), soft borders (#3b2f4f), near-white text (#f6f1fb) and muted lavender-grey copy (#c3b4d8). The single accent is violet (#a78bfa), used for primary buttons, active navigation, links, focus rings and small highlights; primary actions may carry a soft violet gradient (#a78bfa to #c9b8ff). Corners are softly rounded, 8–12px, cards sit on subtle borders with generous padding, and poster artwork is always a 2:3 placeholder with a title fallback. Typography is clean and compact, with tight tracking on page titles and strong weight for section headings. Navigation is a left rail grouped as "Meu espaço", "Descobrir" and "Sistema", with a sticky top bar holding the "Nerd Watch" brand, a "Buscar…" command field and theme/link actions; on narrow screens a bottom tab bar shows Início, Explorar, Biblioteca, Agenda and Mais. All UI copy is Brazilian Portuguese (pt-BR). The mood is quiet cinema: dark, warm, poster-led, never glossy or corporate.

## Telas

### Início

Rota: `/`

A warm editorial home opens with a plain header: a greeting such as "Boa noite", the date and digest "segunda-feira, 30 de novembro · 3 em andamento · 8 na fila", plus ghost buttons "O que assistir hoje" and "Organizar início". A wide cinematic hero carousel shows an in-progress title with backdrop art, a violet highlight, metadata, and "Continuar"/"Ficha" buttons. Below are stacked rails of poster cards: "Continuar assistindo" with 16:9 cards and "Limpar", "Em andamento" with "Ver biblioteca", "Próximos episódios", "Top 10 de 2026" with numbered badges, "Hoje e amanhã" with "Ver agenda", "Para você", "Novo nos canais", "Dos seus addons" with "Gerenciar", and "Domínio público" with "Ver tudo". KPI tiles and an "X de Y recursos ligados" accordion follow, plus a "Seu ano em 2026" card with a sparkline. Empty states read "Nada em andamento".

### Busca

Rota: `/search`

The search screen centers on discovery. A large "Buscar" heading sits above a short description of every source, then a wide omnibox labeled "Buscar no catálogo" with the placeholder "Nome do filme, série ou novela" and the hint "Enter busca; setas escolhem uma sugestão". With no query, suggestions show "Buscas recentes"; while typing, they switch to "Títulos". Results appear as a responsive poster-card grid that fills in as each source answers, with pill sub-tabs counting types (Tudo, Filmes, Séries, Anime, Addons) and a "Pessoas" section of round person cards. Loading shows eight skeleton cards and "Buscando…". Empty queries show "Digite o nome de um título acima"; no results show "Nada encontrado para …". A warning banner offers "Tentar de novo", and a missing TMDB key adds a link to "Configure a TMDB_API_KEY".

### Ficha de título

Rota: `/title/...`

A back link "Voltar" leads into a tall cinematic hero with backdrop or poster, a large title, and a metadata line such as "Série · 2024 · ⭐ 8.1 · Em exibição". The synopsis clamps to five lines with "Ler mais", and actions include "Onde assistir", "Trailer" and a primary play button. Below, a two-column layout has a trailer frame and an episode browser on the left: season pills, a "Buscar episódio" field, "Ordenar episódios", Grade/Lista toggles, "Só não vistos", and episode cards with stills. The right sidebar stacks cards: "Seu progresso" with a ring, "Onde assistir" grouped as "Incluso na assinatura", "Alugar" and "Comprar", "Sua lista" with status controls, "Fontes", "Streams dos addons", "Legendas", cast and seasons. Archive titles instead show an inline player, torrent download and subtitles; films get an empty state about copyright.

### Domínio público

Rota: `/public-domain`

This is a library-style browsing page for free media. A plain "Domínio público" header explains the mix of long films, silent cinema, film noir, animation, classic TV, newsreels, US government films, Prelinger, NASA and Wikimedia Commons. A labeled select "Fonte do acervo" lists options such as "Tudo (Archive + Commons + NASA)", "Internet Archive · …", "NASA · vídeos oficiais" and the Commons license scopes. Beneath it, a full-width "Buscar no acervo" field uses the placeholder "Buscar no acervo (ex: Chaplin, terror, Lua)...". Results form a dense grid of 160px poster cards with year or license as the meta line. Loading shows twelve skeleton cards; a failed source shows "… indisponível agora"; an empty shelf says "Nada encontrado nesse acervo".

### Biblioteca

Rota: `/library`

The library is a control room for saved titles. A "Biblioteca" heading carries the count "N títulos salvos". A bordered filter panel holds status pills — Tudo, Assistindo, Quero ver, Assistido, Abandonado — each with a count, a "Filtrar por nome" search field, and selects for "Origem", "Tag" and "Ordenar por". On the right sit a Grade/Lista segmented control, an "Ações" menu with "Adicionar à mão", "O que assistir hoje" and "Selecionar", plus saved-view chips and "Salvar visão atual". Selection mode adds a bulk bar: "N de M selecionados", Todos/Nenhum, "Mudar status…", add-to-list and a red-outlined "Remover da lista". Content is either a poster grid or a table with Título, Status and Nota. Empty states read "Sua biblioteca está vazia" and "Nada neste filtro" with "Limpar filtros".

### Listas

Rota: `/lists`

A simple, friendly lists index opens with the "Listas" heading and the line "Coleções suas, só neste computador. Um título pode estar em várias listas." A compact inline form offers "Nome da nova lista" and a primary "Criar lista" button with a plus icon. Below, a responsive grid of tall list cards shows a single poster cover, the list name and "N títulos"; cards are links with a visible violet focus ring. A ghost "Carregar mais (N)" button follows. A second section, "Listas inteligentes", explains saved library views and shows the same cards with a count plus the rule text. Loading uses skeletons; failures show "Não foi possível carregar as listas" with retry; the empty state says "Nenhuma lista ainda" and points to the title page.

### Detalhe de lista

Rota: `/lists/:id`

A "Listas" back link leads to a plain header with the list name, optional description, the count "N títulos" and two actions: "Editar nome e descrição" and a red-outlined "Excluir lista" that asks for confirmation. Editing reveals an inline form with "Nome", "Descrição (opcional)", "Salvar" and "Cancelar". The body is an ordered stack of compact cards, one per title: a numeric position, a small 2:3 poster, a link with the title and year, and three icon buttons for up, down and remove. The order is the actual saved order. An empty list shows "Lista vazia" with guidance to add titles from a title page or the Biblioteca. A polite status line at the bottom reports moves, removals and saves.

### Agenda

Rota: `/agenda`

The release calendar opens with "Agenda", a description about followed titles and weekly premieres, and a ghost "Assinar no calendário" button. A seven-day strip shows counts per day, followed by three pill filter rows: windows "7 dias", "14 dias", "30 dias", "60 dias"; types Tudo/Séries/Filmes/Animes; and places "Qualquer lugar"/Streaming/Cinema. A large spotlight hero highlights one entry with backdrop and "Ver detalhes". Entries are grouped under long Portuguese day headings, each card pairing a poster with origin, where-to-watch, rating, a violet countdown like "em 3 dias", the episode line, genres, synopsis and "Trailer"/"Página" links. A final "Estreias para descobrir" section offers "Mostrar mais N estreias". Empty and filtered states explain themselves and offer "Limpar filtros".

### Diário

Rota: `/diary`

The diary is a quiet chronological log. A plain "Diário" header explains "Tudo que você terminou, em ordem, com a nota que deu na hora." Entries are grouped by month, each month introduced by a section heading. Every row is a slim interactive card inside a full-width link: a 44px poster thumbnail, the title in strong text, the rating label underneath, and the completion date on the right. Rows stack with small gaps, so the page reads like a viewing journal rather than a media grid. A ghost "Carregar mais (N)" button extends the list. Loading uses six skeleton rows; failures show "Não foi possível carregar o diário agora" with retry. The empty state uses a clock icon and says "Nada no diário ainda", explaining that marking a title as watched fills it automatically.

### Estatísticas

Rota: `/stats`

A year-in-review dashboard begins with "Estatísticas" and a description of completions, time, genres and ratings. A filter row offers an "Ano" select, a "Ritmo da fila" select with values like "1 h por dia", and a "Compartilhar ano" button. Six KPI tiles show finished titles, hours, active days, average rating, top genre and busiest weekday. A "Meta do ano" card pairs a large progress ring with a numeric goal field; "Biblioteca" shows a segmented status bar and estimated time, while "Fila (quero ver)" gives a headline and forecast. Charts include a full-year activity heatmap, "Por mês" stacked columns, "Dia da semana" bars, "Distribuição de notas" and "Gêneros mais vistos", each with a collapsed "Ver os números" table. A "Como calculamos" accordion closes the page. Empty state: "Ainda não há dados para estatísticas."

### Canais do Telegram

Rota: `/telegram`

This page manages video channels and folders. A "Canais e pastas" header explains that Telegram channels and video folders from Drive, local storage, WebDAV, Jellyfin or YouTube play inside the app. An add form combines a field labeled "@usuário ou link do canal", a "Modo do canal" select (public channel, bot, personal account, plus configured sources) and a primary "Adicionar" button. A "Novo nos canais" carousel shows recent videos with "Atualizar" and "ver canais". Action buttons "Meus canais" and "Selecionar" sit above the grouped grid; selection mode adds "N de M selecionados", Todos/Nenhum and a confirm "Remover". Groups appear as sections with poster cards showing origin and "N vídeos". Empty states cover no channels, loading and failure.

### Canal

Rota: `/telegram/:id`

A "Canais" back link precedes a channel hero with a round 112px avatar, the channel name, origin badge, counts of videos and subgroups, the public link and description. Primary actions are "Reproduzir tudo", "Copiar link" and an open-on-origin link. Tab pills switch between "Vídeos", "Tópicos" and "Fixados", each with a badge. The video tab has an order select, Grade/Lista icon toggles, "Atualizar", a search field, a live count, topic tabs, a "Fixados" shelf and a responsive grid of video cards with thumbnails, titles, durations, "Continuar de …" and file/date facts. The right sidebar holds a "Sua lista" card with status controls and a red-outlined "Remover canal" confirm. Topics become wide-cover cards; pinned posts appear as text cards with playable video and "Abrir no Telegram".

### Player

Rota: `/watch/:id/:msg`

An immersive YouTube-like player fills the screen without the mobile tab bar. The main column holds a black, aspect-ratio stage with native controls, an optional embed iframe, and a centered end card reading "Fim dos vídeos de …", "Próximo canal: …", a countdown and "Assistir agora"/"Ficar aqui". Under the video: a ghost "Voltar ao canal", the video title as h1, the file name, a channel row with avatar, name, date and duration, and actions "Link", "Minimizar" and the origin link. A surface block shows the description. The right aside is "Próximos vídeos": a "Reprodução automática" switch, an "Ordem" select, and rows with wide thumbnails, durations and "parou em …", followed by earlier items and a round "Próximo canal" row. Missing videos show "Vídeo não encontrado neste canal".

### Player de episódio

Rota: `/play/...`

A dedicated episode player uses the same two-column shell. The left stage shows a dark video area or a placeholder card with the episode still, a status such as "Procurando fontes…", "Escolha uma opção em “Onde assistir”." or an "Instalar um addon" button. An end card announces "A seguir: T1 · E02" with a countdown. Below, a ghost back button carries the series name, then the episode name as h1, a metadata line with code, runtime and air date, and actions "Anterior", "Próximo", "Marcar visto até aqui" and a "Próximo episódio automático" switch. The synopsis and a keyboard hint follow. The sticky right aside has two tabs, "Episódios · T1" and "Onde assistir": the first is a scrollable queue of wide-still rows with codes and seen states; the second lists stream groups per addon.

### Conexões

Rota: `/connections`

A connection hub starts with "Conexões" and the promise that everything external lives in one place. Section "Contas e armazenamento" holds two large cards: Telegram, with a four-step stepper (Credenciais, Escanear, Verificação, Pronto) and QR login, and Google Drive, with client ID/secret fields and a connect button. "Fontes de vídeo" is a three-column grid of source cards, each with an icon, title, description, status badge ("Conectado", "Falta autorizar", "Não configurado"), labeled fields, a "Salvar (substituir)" button and a collapsed setup guide. "Recursos do servidor" shows cards for Catálogo TMDB, Catálogo TVmaze, Catálogo AniList, Legendas (OpenSubtitles) and Streaming P2P, each marked "Ativo" or "Desligado". A small version line closes the page.

### Dados

Rota: `/data`

A focused import/export page is titled "Importar e backup" and explains that a full JSON backup, a CSV spreadsheet and a MyAnimeList list can move the library, and that nothing leaves the computer. A two-column grid holds two large cards. "Backup completo" offers "Exportar backup" and "Importar backup", plus a confirmation dialog titled "Importar este backup?" that names the chosen file and warns about replacing records before "Confirmar importação". "Biblioteca em planilha" offers "Baixar CSV", "Importar CSV" and "Importar MAL (XML)", then shows a live report area with a summary, an optional note and a list of per-line problems. Both cards use icons, short descriptions and status alerts for success or failure.

### Credenciais

Rota: `/credentials`

A security-focused page lists keys and tokens. The "Credenciais" header explains they live only in the local .env file and never return to the screen. A two-column grid of section cards groups fields under Catálogo, Telegram, Drive and Notificações, each card headed by an icon and title. Every credential shows its variable name as inline code and a dot badge such as "configurada ••••1234" or "não configurada". The field label, masked input and eye toggle sit below, with help text and an optional "Vale depois de reiniciar o app" note. Actions are "Salvar", "Testar" when supported, and a confirm "Remover". Inline status text reports success or error. Loading uses skeletons; failure shows "Não foi possível carregar as credenciais" with retry.

### Ajustes

Rota: `/settings`

Settings is a searchable grid of preference cards. The header reads "Ajustes e avisos", followed by a "Buscar nos ajustes" field with the placeholder "tema, avisos, versão…". Each card uses a small icon tile, a heading and a one-line state description. "Tema" offers a radio group for the dark "Sala escura" default and "Sistema". "Atalhos de teclado" explains Ctrl K, g + letter and ? with a "Ver atalhos" button. "Esconder" holds a comma-separated genres field and switches for hiding types in Descobrir. "Avisos de lançamento" carries a green "Ligados" or neutral "Desligados" badge. "Versão do app" offers "Baixar vN" when an update exists. "Relatar problema" and "Acesso por token" with "Sair" complete the grid. A query with no match shows "Nenhum ajuste para …".

### Addons

Rota: `/addons`

An addon manager begins with "Addons do Stremio" and a warning that nothing is preinstalled and content belongs to each publisher. A form field "Link do manifest do addon" accepts an https manifest or stremio:// link, with a primary "Instalar" button and inline validation errors. When any addon exposes catalogs, a ghost "Descobrir nos catálogos" button appears. Installed addons are stacked cards: a 48px logo, name and version, host, description, capability summary, live status such as "Status: respondendo", and resource chips. Each row ends with "Explorar", a "Ligado"/"Desligado" toggle and a confirm "Remover". Loading shows skeleton rows; failures and the empty state ("Nenhum addon instalado ainda") use centered empty panels.

### Descobrir

Rota: `/descobrir`

A poster-led discovery feed is built from installed addon catalogs. The "Descobrir nos addons" header counts visible catalogs and addons and offers "Gerenciar catálogos". An optional "Meu feed" carousel mixes items from every visible catalog. Each catalog then gets its own horizontal rail titled "Addon · Catálogo", with a "ver tudo" link and 168px poster cards showing title and year. Rails load independently with skeletons; a slow or broken addon only affects its own rail and shows a retry state. An empty catalog says "Este catálogo está vazio agora". The manager dialog, "Gerenciar catálogos", offers a "Meu feed" switch, up/down ordering and per-catalog "Visível" switches. Global empty states cover no catalog addons and all catalogs hidden.

### Navegar addon

Rota: `/addons/:id`

A catalog browser opens with a back button labeled "Addons" and a cinematic hero showing the addon name and host over its background art. A labeled "Catálogo" select lists every published catalog with its type. Below, "Buscar neste catálogo" is enabled only when the addon supports search; otherwise the placeholder says "este catálogo não aceita busca". A second select, "Filtrar por gênero", appears when the catalog declares genres, starting with "Todos". Results fill a responsive grid of poster cards with title and year. Paginated catalogs end with a ghost "Carregar mais" button. Loading shows a media skeleton; an empty result says "Nada encontrado neste catálogo"; failures render an alert empty state; a missing addon shows "Addon não encontrado ou sem catálogo".

### Item de addon

Rota: `/addons/:id/:type/:item`

An addon item page opens with a back button and a hero: poster artwork, title, a compact facts line (year · runtime · genres), the description or "Sem sinopse disponível.", and a ghost "Trailer" button. The two-column body places a trailer frame and the player slot on the left. The right column stacks cards: "Streams" with the current episode label, grouped stream lists per addon (name, host, "via catálogo", stream cards, "mostrar todos"), plus loading, error, "Nenhum stream para este título." and "Escolha um episódio abaixo para carregar os streams." states; "Episódios" with a season select, "Filtrar episódio" and a clickable episode list; and "Legendas". Selecting an episode swaps the stream list and scrolls it into view.

### Pessoa TVMaze

Rota: `/person/tvmaze/:id`

A person profile starts with a "Voltar" link and a hero portrait poster, the person's name, and a single facts line such as "nasc. 12 de mar. de 1970 · 56 anos · Estados Unidos · feminino". A "Ver na TVmaze" action opens the source page. Below, two stacked sections list credits: "Atuação · N séries" and "Equipe · N séries", each a vertical list of compact cards showing the series name in strong text and the roles underneath. Every card links to the TVmaze title page. When both lists are empty, a centered "Sem créditos listados" panel appears. A small attribution line closes the page: "Dados: TVmaze, licença CC BY-SA." Loading uses a media skeleton; failures use the shared retry panel.

### Commons

Rota: `/commons/:title`

A Wikimedia Commons video page opens with a back button labeled "Voltar" and a plain header carrying the video title and the line "Wikimedia Commons · author". The two-column body is dominated by a large inline player inside a rounded bordered surface. Under it, a "Sobre o vídeo" heading and the free-text description. The right sidebar card "Licença e origem" lists the license as a link, any credit note, and stacked buttons: "Página de origem", "Baixar o arquivo" and, when available, "Baixar a legenda". If the browser cannot play the file, a warning explains and points to download or the source page. Loading shows a media skeleton; failure shows "Vídeo indisponível em Wikimedia Commons" with retry.

### NASA

Rota: `/nasa/:id`

A NASA video page mirrors the public-media layout: a "Voltar" back button, a plain header with the video title, and the metadata line "NASA · center · year". A large inline player occupies the main column inside a rounded bordered surface, followed by "Sobre o vídeo" and the description text. The right card, "Licença e origem", shows the license, the credit line "O uso da mídia não implica endosso da NASA.", and stacked actions: "Página de origem", "Baixar o vídeo" and "Baixar a legenda" when a subtitle file exists. An unsupported-browser warning offers download or the source page. Loading uses a media skeleton; a failed load shows "Vídeo indisponível em NASA" with a retry button.

