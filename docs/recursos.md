# Recursos

[← README](../README.md)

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
| 🔔 **Avisos de lançamento** | um aviso por lançamento da sua lista, por webhook ou [ntfy](providers/notifications.md) (configurado no `.env`, desligado por padrão); antecedência de 0 a 7 dias |
| 📅 **Assinar a agenda** | feed `.ics` em `/api/calendar.ics` (`?days=`, padrão 60, máx. 365) com os mesmos lançamentos; cada evento tem UID estável, então reassinar não duplica. Botão **Assinar no calendário** copia o link. No detalhe de cada lançamento, **Baixar .ics** salva só aquele evento (`/api/calendar/event.ics`), inclusive estreias descobertas. Só alcança apps que rodam na mesma máquina, porque o servidor escuta em `127.0.0.1` |
| ✨ **Animações** | troca de tela com transição, marca do menu que desliza até o item atual, cartões em cascata quando a prateleira aparece, destaque cuja arte assenta e fica para trás na rolagem, progresso que enche, pôster que sobe ao passar o mouse, confete ao marcar como assistido. Tudo desliga com `prefers-reduced-motion` |
| ⌨️ **Ctrl K** | paleta de comandos (títulos, canais, ações) e atalhos `g`+letra (`?` mostra a lista) |
| 🎬 **Logo do título** | o Início e a ficha mostram o logo da série ou do filme com o nome embaixo (Cinemeta, sem chave); logo preto ou branco é pintado para não sumir no tema. A imagem vem de `images.metahub.space`. Sem logo, fica o nome |
| 🧭 **Navegação e tema** | cinco destinos em texto no topo (Início, Explorar, Biblioteca, Agenda, Canais) e Ajustes no menu da conta; telas irmãs viram abas: Biblioteca (Títulos, Listas, Diário, Estatísticas, Sessão), Explorar (Buscar, Catálogos, Domínio público) e Ajustes (Geral, Conexões, Addons, Credenciais, Dados). Os atalhos `g + letra` e as rotas antigas continuam valendo. No celular os cinco destinos ficam numa barra inferior, ao alcance do polegar. Tema escolhido em Ajustes (ou `v`, que alterna escuro, claro e do sistema); **Sair** só aparece com `ACCESS_TOKEN` |
| 🔌 **Fontes de vídeo** | pasta local, WebDAV, S3, Dropbox, OneDrive, Jellyfin/Emby, Plex, PeerTube, YouTube e Dailymotion (embed), coleções da Internet Archive, listas IPTV (M3U) e torrent: cada pasta/biblioteca vira um canal, com a mesma fila, miniaturas e "continuar assistindo". Ver [Fontes de vídeo](fontes-de-video.md) |
| 📚 **Mais catálogos** | **TVmaze** (séries e datas de episódios no calendário) e **AniList** (anime), sem chave; **Trakt** importa o que você já assistiu (e reimporta sozinho com `TRAKT_AUTO_IMPORT_HOURS`) |
| ☁️ **Progresso no servidor** | "continuar assistindo" também fica no SQLite: sobrevive a limpar o navegador e vai no backup |
| ⏭️ **Pular abertura e créditos** | no player do episódio, botão "Pular abertura/recapitulação/créditos" com marcas na barra e contagem para o próximo episódio nos créditos. Tempos do [IntroDB e do AniSkip](providers/skip-times.md), sem chave. A barra mostra também a que horas o episódio termina |
| 🌙 **Temporizador de sono** | no player (palco ou barra fixa), pausa o vídeo depois de 15, 30, 45, 60 ou 90 minutos; o tempo restante fica na barra e continua correndo entre episódios |
| 🔀 **Fontes no player** | o player do episódio junta as respostas dos addons antes de tocar ("Tocar agora" não espera o mais lento), lembra a fonte por série, troca de fonte pelo menu "Fonte e qualidade" mantendo o segundo e passa sozinho para a próxima quando o navegador não toca a escolhida. "Assistir" da ficha pré-busca as fontes |
| 🏷️ **Selos e spoilers** | pôsteres com nota, "N novos" episódios e carimbo "assistido"; sinopse e imagem dos episódios ainda não vistos ficam borradas até você revelar (ou ligar "Mostrar sinopses futuras"). Séries com mais de 8 temporadas trocam as abas por uma lista |
| 🔁 **Vínculo errado?** | na ficha de um título da biblioteca, troca o título do catálogo ligado; status, nota, histórico e listas vão junto (`POST /api/library/:id/relink`) |
| 🔍 **Busca rápida** | sugestões de títulos enquanto digita (TMDB com chave; sem ela, o Cinemeta oficial do Stremio, sem chave), buscas recentes e resultados que aparecem fonte a fonte (`GET /api/search?source=`, `GET /api/search/suggest`) |
| 🔥 **Em alta e Top 10** | o Início mostra o que está em alta no destaque (com "Minha lista" para guardar) e dois Top 10, filmes e séries. Com `TMDB_API_KEY`, é o ranking da semana da TMDB; sem ela, os populares do Cinemeta, sem chave: série abre a ficha da TVmaze e filme leva à busca. No perfil infantil só entra o que a TMDB marca como família (`GET /api/trending`) |
| ⏳ **Para ver em menos de 1h30** | trilho no Início com os filmes de até 90 minutos da sua lista "quero ver", com a duração na capa; sem duração conhecida, fica de fora |
| 🧭 **Catálogos e feed** | em Descobrir, "gerenciar catálogos" ordena e esconde catálogos dos addons e liga "Meu feed", um trilho que mistura todos. Início com destaque rotativo e "Organizar início" para reordenar ou esconder as seções (vale só no navegador) |
| 🛟 **Ajustes e ajuda** | busca dentro dos Ajustes, prévia ao vivo do estilo da legenda, faixa e tela amigável sem internet e **Relatar problema** (abre uma issue no GitHub já preenchida; nada é enviado sozinho) |
| 💡 **Tela ligada** | enquanto um vídeo toca, o app pede ao navegador para não apagar a tela (Wake Lock); pausou ou trocou de aba, libera |
| 🔞 **Filtro adulto** | a busca de domínio público (Internet Archive e Commons) descarta títulos com termos adultos |
| 🏷️ **Tags** | tags livres em cada título (na ficha, separadas por vírgula), filtro por tag na Biblioteca; vão no backup |
| 🙈 **Esconder** | em Ajustes, gêneros que somem das estreias da Agenda e tipos de catálogo que somem de Descobrir; sua lista nunca some |
| ✍️ **Adicionar à mão** | para o que nenhum catálogo acha (curta, festival, vídeo de família): nome, tipo, ano, pôster e sinopse, editáveis na ficha (`POST /api/manual-titles`) |
| 📡 **Scrobble do Jellyfin e do Plex** | terminou no Jellyfin (ou no Plex, com Plex Pass), marca aqui: filme vira "assisti" e série avança o marcador ([docs](providers/scrobble.md)) |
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

Há também a fonte **Torrent** (em [Fontes de vídeo](fontes-de-video.md)), que aceita um magnet ou um
`.torrent` que **você** cola. Ela existe por decisão explícita do dono do app: não traz busca, indexador
nem lista de sites, descarta web seeds declarados no arquivo e só mostra o aviso de que você deve
assistir apenas o que tem direito. Desligue com `TORRENT_ENABLED=false`.

## Biblioteca em planilha (CSV e MyAnimeList)

Em **Conexões → Biblioteca em planilha**: baixe sua lista como CSV (abre no Excel e no Sheets) ou importe um CSV
deste formato. Dá também para importar o XML exportado do MyAnimeList.

- **Exportar:** `GET /api/library/export.csv`. Título, ano, tipo, status, nota, temporada e episódio atuais,
  notas, `tmdb_id`, data de inclusão, listas e a origem (`source`, `source_id`). Células que viram fórmula na planilha recebem um apóstrofo.
- **Importar CSV:** `POST /api/library/import.csv`. Idempotente: reimportar o mesmo arquivo não duplica nada, e
  cada linha ruim vem no relatório com o número da linha. Teto de 1 MiB e 2000 linhas.
- **Importar MyAnimeList:** `POST /api/library/import.mal`. Lê o status e a nota e casa cada id do MAL com o anime
  do AniList (consulta online por `idMal`, em lotes de 50 e dentro do limite de 30/min). O título é criado no
  catálogo na hora. O que o AniList não reconhece fica em "sem correspondência"; falha parcial da consulta é
  avisada e vale tentar de novo. Não há chute por nome ([ADR 0010](adr/0010-importar-mal-por-idmal.md)).

Formato, regras de casamento, mapeamento de status e o que não foi provado: [docs/providers/importers.md](providers/importers.md).
