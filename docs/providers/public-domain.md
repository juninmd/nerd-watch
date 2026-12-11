# Domínio público (fontes e licenças)

A tela **Domínio público** lista só fontes que publicam a licença de cada item. Sem conta, sem chave.

| Fonte | O que traz | Licença | Como toca |
|---|---|---|---|
| Internet Archive `all` | união de todas as coleções abaixo (~86 mil itens em 2026-11-30) | a regra de cada coleção | MP4/WebM direto, embed da Archive ou P2P |
| Internet Archive `feature_films` | longas clássicos | curadoria da Archive como domínio público / licença livre | idem |
| Internet Archive `silent_films` | cinema mudo | idem (acervo de filmes mudos) | idem |
| Internet Archive `prelinger` | filmes de arquivo (publicidade, educação, indústria) | Prelinger Archives, sem restrição conhecida | idem |
| Internet Archive `nasa` | vídeos da NASA | mídia da NASA, em geral sem copyright (confira o item) | idem |
| Internet Archive `Film_Noir` | film noir | curadoria da Archive (Moving Image Archive) | idem |
| Internet Archive `SciFi_Horror` | ficção científica e terror clássicos | idem | idem |
| Internet Archive `universal_newsreels` | cinejornais Universal (1929–1967) | cinejornais em domínio público nos EUA | idem |
| Internet Archive `usgovfilms` | filmes do governo dos EUA (inclui o FedFlix, ~13,5 mil) | obra do governo federal, sem copyright (17 U.S.C. §105) | idem |
| Internet Archive `moviesandfilms` | filmes em geral | **só itens com `licenseurl` de domínio público/CC0** (declaração de quem enviou) | idem |
| Internet Archive `animationandcartoons` | animação, desenhos, brickfilms | idem (filtro de licença) | idem |
| Internet Archive `classic_cartoons` | desenhos clássicos (Film Chest) | idem (filtro de licença) | idem |
| Internet Archive `classic_tv` | séries e TV clássica | idem (filtro de licença) | idem |
| Internet Archive `short_films` | curtas enviados por usuários | idem (filtro de licença) | idem |
| Internet Archive `vintage_cartoons` | desenhos antigos enviados por usuários | idem (filtro de licença) | idem |
| Internet Archive `more_animation` | curtas de animação | idem (filtro de licença) | idem |
| Internet Archive `Comedy_Films` | comédia clássica | idem (filtro de licença) | idem |
| Internet Archive `feature_films_picfixer` | longas da coleção Picfixer | idem (filtro de licença) | idem |
| Internet Archive `TheVideoCellarCollection` | longas e curtas do Video Cellar | idem (filtro de licença) | idem |
| Internet Archive `computersandtechvideos` | computadores e tecnologia | idem (filtro de licença) | idem |
| Internet Archive `culturalandacademicfilms` | filmes acadêmicos e culturais | idem (filtro de licença) | idem |
| Wikimedia Commons `Films in the public domain` | filmes em domínio público, com subcategorias (~2,1 mil) | categoria curada pela comunidade; a licença de cada arquivo é mostrada | `<video>` direto do `upload.wikimedia.org` |
| Wikimedia Commons `Public domain` | todo o domínio público do Commons, com subcategorias (~135,8 mil vídeos) | idem (inclui clipes curtos, NASA, governo e cinema antigo) | idem |
| Wikimedia Commons `CC-Zero` | vídeos com dedicação CC0 (~12 mil) | CC0 (domínio público) | idem |
| Wikimedia Commons (busca livre) | qualquer vídeo de licença livre, incluindo os filmes abertos da Blender Foundation | cada arquivo mostra a própria licença (PD, CC0, CC BY, CC BY-SA); a CC BY exige atribuição, por isso o autor aparece | idem |
| PeerTube (Sepia Search) | vídeos de qualquer instância pública, **só** com licença declarada (CC BY, BY-SA, BY-ND, BY-NC, BY-NC-SA, BY-NC-ND ou dedicação ao domínio público) | a licença que o autor escolheu; a ficha mostra o rótulo e o link da licença | arquivo MP4/WebM da instância, ou embed oficial quando a instância só serve HLS |
| NASA Images API | vídeos oficiais da NASA, sem chave (~8,9 mil) | mídia da NASA de uso livre, sem endosso; a página mostra o aviso | MP4 direto de `images-assets.nasa.gov`; legenda `.srt` quando existe |

- A lista de coleções da Archive é **fechada** (`PUBLIC_DOMAIN_COLLECTIONS` em `providers/archive.ts`); o `collection` da query é validado contra ela. Coleções abertas a upload (`opensource_movies`, `community`) ficam de fora de propósito.
- `all` não é uma coleção da Archive: monta a união das curadas com as de licença marcada (cada grupo com sua regra). É o padrão da tela e da busca global.
- Coleções de envio livre (`moviesandfilms` em diante na tabela) recebem o filtro `PUBLIC_DOMAIN_LICENSE_CLAUSE`: `licenseurl` em `publicdomain/mark/1.0`, `licenses/publicdomain` ou `publicdomain/zero/1.0`. A marcação é do uploader; a Archive não a audita, por isso o rótulo diz "licença livre marcada".
- Medido na API real (2026-11-30), itens `mediatype:movies`: `all` ~86 mil; `usgovfilms` 24.830 (11.882 com licença marcada); `universal_newsreels` 611 (595); `short_films` 4.747 (1.326); `vintage_cartoons` 481 (153); `more_animation` 1.182 (289); `Comedy_Films` 1.584 (465); `feature_films_picfixer` 355 (307); `TheVideoCellarCollection` 230 (145); `computersandtechvideos` 139.019 no total, mas só 240 com licença marcada; `culturalandacademicfilms` 71.731 no total, 243 com licença marcada. As coleções curadas foram conferidas (todas devolvem vídeos).
- Commons: a API exige `User-Agent` identificável. Só entram arquivos de vídeo servidos por `upload.wikimedia.org`. Os escopos usam `deepcat:` em `Films in the public domain` (2.113 vídeos), `Public domain` (135.836) e `CC-Zero` (12.035), medidos em 2026-11-30. Itens `.ogv` podem não tocar em alguns navegadores (há botão para baixar).
- NASA: a API `images-api.nasa.gov` não pede chave. A busca filtra `media_type=video`; o detalhe lê `/asset/<id>` e prefere o derivado `~mobile.mp4` (o `~orig.mp4` é o último recurso), com `.srt` quando o item tem. Total de 8.870 vídeos em 2026-11-30. O uso não implica endosso da NASA.

- PeerTube: a busca usa o índice oficial `sepiasearch.org/api/v1/search/videos` com `licenceOneOf=1..7`, `nsfw=false`, `isLive=false` e `durationMin=300`; vídeo sem licença, adulto (filtro de título), ao vivo ou de host inválido é descartado. A ficha (`/api/peertube-open/:host/:uuid`) revalida o host (`parseInstanceHost`, mesma barreira de SSRF dos canais), o UUID e a licença, e escolhe o arquivo direto até 1080p. Miniaturas só do proxy de imagens do Sepia. **Fora da opção "Tudo"**: nem todo CC é domínio público. Medido em 2026-12-11: a consulta `film` com licença livre devolve ~10 mil resultados.

## Avaliadas e não incluídas

- **Library of Congress (loc.gov):** os direitos variam por item e a API não foi verificada; entra quando houver um filtro de "sem restrições conhecidas" confirmado.
- **YouTube "domínio público":** não há como provar a licença por item sem a Data API com chave.
- **Public Domain Torrents:** o app só abre torrents da Internet Archive por desenho (ver `torrent/engine.ts`), e a disponibilidade do site não foi verificada.

## Avaliadas nesta rodada e não incluídas

- **Archive `educationalfilms`:** só 5 itens com licença livre marcada; não compensa uma aba.
- **Archive `opensource_movies`, `artsandmusicvideos`, `vlogs`, `gamevideos`, `home_movies`, `newsandpublicaffairs`:** envio aberto, conteúdo de usuário; mesmo com o filtro de licença o volume é de material pessoal, não de acervo. Fora de propósito.
- **Archive `ephemera`, `classic_tv_commercials`, `stock_footage`:** mistura de tipos, comerciais ou clipes curtos; sem valor de catálogo.
- **Archive `saturdaymorningcartoons`, `brick_films`:** 1.706 e 602 itens, mas só 64 e 16 com licença marcada; não compensam uma aba própria.
- **Archive `PeriscopeFilm` (8.989) e `silenthalloffame` (441):** nenhum item com licença marcada/URL de licença; sem como provar o direito por item.
- **Library of Congress (revisitada):** a API `loc.gov/film-and-videos/?fo=json` responde, mas os resultados de vídeo são em boa parte webcasts do próprio LoC e a listagem não traz direito por item de forma confiável. Segue fora.
- **Vimeo CC0:** API exige token de acesso; sem chave no desenho do app.
- **Europeana e DPLA:** exigem chave de API (DPLA devolveu 403 sem chave).
- **Openverse:** só imagem e áudio; `/v1/videos/` responde 404 (conferido em 2026-11-30) e o app não tem player de áudio.
- **Pexels, Pixabay, Smithsonian Open Access:** têm vídeo de licença aberta, mas a API exige chave; ficam para quando houver uma chave opcional no desenho do app.
- **LibriVox (audiolivros) e podcasts:** a API responde (200) e o acervo é domínio público, mas o app não tem player/catálogo de áudio; fora do escopo até existir.
- **Blender open movies:** já cobertos pelo Commons e pelo canal PeerTube `blender_open_movies@video.blender.org` (ver `peertube.md`).

## Avaliadas em 2026-12-11 (rodada de novas fontes)

- **iptv-org (`iptv-org.github.io/api`):** responde (channels.json 8 MB), mas o player do app não toca HLS (`.m3u8`) sem uma dependência nova e a lista mistura canais com direito incerto; fica para uma rodada com hls.js e filtro por emissora oficial.
- **Odysee/LBRY, Rumble, Bitchute:** conteúdo de envio livre sem campo de licença confiável.
- **Vimeo, Jamendo, Europeana, DPLA:** exigem chave ou token (Vimeo devolve 401 sem token; Europeana 403).
- **Kitsu (metadados de anime):** a API responde sem chave, mas o AniList já cobre o catálogo de anime; sem ganho de vídeo.
