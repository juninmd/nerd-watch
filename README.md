<div align="center">

# nerd-watch

**Controle o que você assistiu, está assistindo e quer assistir: filmes, séries e novelas, em streaming ou não.**<br/>
Roda no seu computador, guarda tudo num arquivo SQLite seu e toca o que é de domínio público ou já está nas suas fontes.

[![Release](https://img.shields.io/github/v/release/juninmd/nerd-watch?style=flat-square&color=f0b84a)](https://github.com/juninmd/nerd-watch/releases/latest)
[![Bun](https://img.shields.io/badge/Bun-1.4-000?style=flat-square&logo=bun&logoColor=white)](https://bun.sh)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](tsconfig.json)
[![Hono](https://img.shields.io/badge/Hono-5-E36002?style=flat-square&logo=hono&logoColor=white)](https://hono.dev)
[![Licença](https://img.shields.io/badge/licen%C3%A7a-Apache--2.0-blue?style=flat-square)](LICENSE)

[Telas](#-telas) · [Rodando](#-rodando) · [Como funciona](#-como-funciona) · [Expor na rede](#-expondo-fora-do-localhost) · [Documentação](#-documentação)

<img src=".github/assets/screenshots/home.webp" alt="Início do nerd-watch com a série Os Vampiros (1915) em destaque, o próximo episódio e outras séries em andamento" width="860" />

</div>

---

## 🏆 Por que usar

- **Uma fila só** para o que está espalhado: streaming, Telegram, addons do Stremio, Internet Archive, pastas locais, Jellyfin, Plex.
- **Sabe onde você parou**, por episódio e por segundo, em todos os aparelhos que abrem o seu servidor.
- **Seus dados ficam com você:** um arquivo SQLite local, sem conta e sem servidor nosso no caminho.
- **Funciona sem chave nenhuma.** Com uma chave gratuita da TMDB, ganha capas, elenco e "onde assistir".

| Medida (2026-12-25, commit `aafe516`) | Resultado |
|---|---|
| `bun run check` | 3643 testes, 0 falhas; lint e `tsc` sem erro |
| Biblioteca com 2000 títulos (`bun run bench`, p50) | lista inteira 10 ms · filtro por status 3 ms · próximos episódios 1 ms · gravar nota 0,3 ms |
| Primeira tela | 276 kB trafegados; na revisita, 1 requisição e 0 kB |

Medido num sandbox Linux com banco fictício: serve para comparar commits, não como promessa para a sua máquina. [Saída completa](docs/evidence/medicoes.txt) · [histórico de desempenho](docs/desempenho.md).

---

## 📸 Telas

| | |
|---|---|
| ![Biblioteca com abas por status, filtros e grade de cartazes](.github/assets/screenshots/library.webp)<br/>**Biblioteca** · status, nota, tags, filtros e ações em lote | ![Ficha de Os Vampiros com arte larga, progresso de 8 de 10 episódios e ações](.github/assets/screenshots/title.webp)<br/>**Ficha** · progresso, episódios, onde assistir e legendas |
| ![Estatísticas de 2026 com horas assistidas, composição da biblioteca e mapa de atividade](.github/assets/screenshots/stats.webp)<br/>**Estatísticas** · <kbd>g</kbd> <kbd>e</kbd> · o seu ano, com mapa de atividade | ![Sessão agora com seis opções que cabem em duas horas](.github/assets/screenshots/session.webp)<br/>**Sessão agora** · o que da sua fila cabe no tempo que você tem |

<details>
<summary><b>Celular e busca rápida</b></summary>
<br/>

![Início, biblioteca e ficha em 390 px, com a barra de navegação embaixo](.github/assets/screenshots/mobile.webp)

![Paleta de comandos mostrando títulos da biblioteca que contêm "ca"](.github/assets/screenshots/palette.webp)

**Busca** · <kbd>Ctrl</kbd> <kbd>K</kbd> · títulos, canais e ações sem tirar a mão do teclado (<kbd>?</kbd> mostra todos os atalhos)

</details>

App real com um banco de demonstração: só obras em domínio público ou de licença livre. Os cartazes foram desenhados para estes prints; no uso normal, as capas vêm da TMDB.

---

## ✨ O que ele faz

| | |
|---|---|
| 🗂️ **Biblioteca** | quero ver, assistindo, assistido e abandonado; nota, notas livres, tags, listas, diário e histórico de revisões |
| 🔖 **Onde você parou** | próximo episódio de cada série, "continuar assistindo" no segundo certo, marcar temporada inteira |
| 🗓️ **Agenda** | estreias e episódios do que você acompanha, assinável no calendário (`.ics`), com aviso por webhook, ntfy, Discord ou Telegram |
| ▶️ **Player** | pular abertura e créditos, legenda automática que se alinha pelas falas, segunda legenda, temporizador de sono, transmitir para a TV |
| 🔌 **Fontes de vídeo** | Drive, pasta local, WebDAV, S3, Dropbox, OneDrive, Jellyfin, Plex, PeerTube, YouTube, IPTV, addons do Stremio, Telegram e torrent que você cola |
| 🎲 **Decidir** | "O que assistir hoje", "Cabe no meu tempo" e recomendações pelo que você avaliou bem |
| 👥 **Em casa** | até 5 perfis, perfil infantil e [assistir junto](docs/assistir-junto.md) com quem está longe |
| 📥 **Trazer a sua lista** | CSV, MyAnimeList e Trakt; Jellyfin e Plex marcam sozinhos o que você terminou |

Lista completa, com as rotas da API: [docs/recursos.md](docs/recursos.md).

> [!IMPORTANT]
> Filmes e séries protegidos por direitos autorais não vêm com o app: ele leva você até o streaming legítimo e só toca o acervo de domínio público e as fontes que **você** conecta. Não há busca de torrent nem lista de sites. Detalhes em [recursos](docs/recursos.md) e [torrent](docs/providers/torrent.md).

---

## 🚀 Rodando

Precisa do [Bun](https://bun.sh) 1.4 ou mais novo.

```bash
bun install
cp .env.example .env     # opcional: ponha a TMDB_API_KEY para o catálogo completo
bun run dev              # http://localhost:7799
```

Quer só ver a interface cheia? Num banco separado do seu: `DB_PATH=/tmp/demo.db bun run seed` e depois `DB_PATH=/tmp/demo.db bun run dev`.

| Outro jeito | Como |
|---|---|
| Docker | `docker compose up -d --build` ([dados, segredos e rede](docs/instalacao.md#docker)) |
| Windows (instalador) | [última release](https://github.com/juninmd/nerd-watch/releases/latest), com [atualização automática](docs/instalacao.md#atualização-automática-e-releases) |
| Android | [APK](android/README.md) ou **Instalar app** no Chrome; os dois abrem o seu servidor |
| Smart TV | DLNA, QR Code ou modo TV; casca para Samsung em [`tizen/`](tizen/README.md) |

As variáveis que mais importam (todas em [`.env.example`](.env.example), nenhuma é obrigatória):

| Variável | Para quê | Padrão |
|---|---|---|
| `TMDB_API_KEY` | busca, capas, elenco e onde assistir ([chave gratuita](https://www.themoviedb.org/settings/api)) | vazio: só TVmaze, AniList e domínio público |
| `PORT` | porta do servidor | `7799` |
| `DB_PATH` | arquivo do banco | `data/nerd-watch.db` |
| `ACCESS_TOKEN` | libera o acesso de fora do `localhost`, com login | vazio: só esta máquina |
| `LOCAL_MEDIA_DIRS` | pastas de vídeo que o app pode ler | vazio |
| `TORRENT_ENABLED` | fonte de torrent | `true` |

---

## 🧭 Como funciona

```mermaid
flowchart LR
  UI["Cliente React<br/>src/client"] -->|"/api/*"| HTTP["Hono em 127.0.0.1<br/>src/server/routes"]
  TAURI["Desktop Tauri<br/>src-tauri"] -->|IPC| HTTP
  HTTP --> REPO["SQL<br/>src/server/repo"] --> DB[("data/nerd-watch.db")]
  HTTP --> PROV["src/server/providers"]
  PROV --> CAT["Catálogos<br/>TMDB, TVmaze, AniList"]
  PROV --> SRC["Suas fontes<br/>pasta, nuvem, Jellyfin, Plex"]
  PROV --> PD["Domínio público<br/>Archive, Commons, NASA"]
  HTTP --> TG["Telegram<br/>src/server/telegram"]
  HTTP --> TOR["Torrent<br/>src/server/torrent"]
```

O servidor é um processo Bun que só escuta em `127.0.0.1`. Ele entrega o cliente (um arquivo de JS por tela), guarda tudo no SQLite e faz a ponte com as fontes: os segredos delas nunca vão para o navegador. O mapa das pastas e as receitas de "onde ponho isso" estão em [ARCHITECTURE.md](ARCHITECTURE.md).

---

## ⚖️ Comparação honesta

**Contra o mercado**, com o que o app **não** faz ainda. A coluna do mercado vem do [discovery](docs/propostas/2026-12-20-substituir-netflix/discovery.md) e da [crítica](docs/propostas/2026-12-20-substituir-netflix/critica.md) (busca na web, páginas não abertas por completo; o que não foi confirmado está marcado lá):

| | nerd-watch | Netflix, Plex, Jellyfin, Stremio |
|---|---|---|
| Servidor | nenhum além do seu computador (Plex e Jellyfin exigem instalar um servidor; Netflix é serviço fechado) | varia, ver ao lado |
| Fontes juntas | torrent que você cola, Telegram, addons do Stremio, Archive.org e Commons, pastas locais, Jellyfin/Plex como fonte | cada um traz o seu catálogo ou a sua biblioteca |
| Posição de reprodução | sincronizada com merge, no seu SQLite, e a mais nova vence mesmo com o relógio de um aparelho errado; Trakt, Jellyfin e Plex entram como entrada | Netflix, Plex e Jellyfin sincronizam pelo servidor deles |
| Legendas | liga sozinha no idioma do aparelho, sincroniza pelas falas do áudio (no aparelho, sem serviço pago), segunda legenda para estudar idiomas, addons + OpenSubtitles por release | Netflix e HBO Max não mostram duas legendas ao mesmo tempo; sincronia pelas falas provada com vídeo de teste num Chrome real, não com filme de verdade |
| Perfis | até 5 pessoas por casa, cada uma com a própria lista, histórico, "continuar assistindo" e sugestões; "Quem está assistindo?" ao abrir | Netflix, Plex e Jellyfin têm perfis |
| Assistir junto | link de convite que abre só o vídeo da sala: play, pausa e pulo de qualquer um valem para todos, com chat ao lado | comparação com o mercado não conferida nesta rodada. Testado com duas telas no mesmo navegador numa bancada, não entre duas casas |
| **Não faz ainda** | classificação indicativa · baixar para ver offline · bitrate adaptativo (HLS) | Netflix, Plex, Jellyfin e Infuse têm download |

Notas de 0 a 10 da própria crítica, em 20/12 (julgamento, não métrica; os perfis vieram depois): legendas 6, continuar 7, busca 4, playback 4, recomendações 3, offline 1. Quem quer "play e esquece" com offline hoje ainda está melhor servido pelos grandes; o nerd-watch vale se a sua fila está espalhada por várias fontes e você quer tudo num lugar só seu.

---

## 👥 Perfis da casa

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
  infantil. Catálogos dos addons, domínio público, Commons e PeerTube ficam fechados para ele (não dizem o gênero),
  e "Para você" só recomenda família e infantil.
- **PIN da casa:** em Gerenciar perfis, um PIN de 4 a 8 números passa a ser pedido para sair de um perfil infantil
  para um adulto e para criar, renomear, apagar ou marcar perfis. Fica só o hash (argon2id), não vai no backup, e
  cinco erros em um minuto bloqueiam novas tentativas por um minuto. É uma trava de casa, não login: quem mexe no
  armazenamento do navegador ainda troca de perfil.
- **Não é login:** quem abre o app escolhe o perfil, sem senha, como na TV da sala. Classificação indicativa ficou
  de fora: as fontes abertas não trazem classificação confiável.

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
- Exceção do [Assistir junto](docs/assistir-junto.md): com o segredo do convite, o convidado entra na sala e recebe uma
  chave e um cookie que abrem só as rotas daquela sala e o caminho exato do vídeo dela. Nada mais do `/api`.
- No navegador, `/login` recebe o token uma vez e grava um cookie `HttpOnly; SameSite=Strict; Path=/`. O valor do
  cookie é a data de expiração mais um HMAC do token sobre essa data, não o token. Nada vai para o `localStorage`.
  O `<video>` e os pedidos de `Range` (streaming) usam o mesmo cookie.
- O login vale 7 dias (`ACCESS_SESSION_DAYS`, de 1 a 90) e se renova sozinho quando falta menos de 1/4 do prazo e
  o app está em uso. Em HTTPS o cookie se chama `__Host-nerd_watch_session`, que um subdomínio vizinho não consegue
  sobrescrever. Quem atualizar a partir de uma versão anterior precisa fazer login de novo uma vez.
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

---

## 🛠️ Desenvolvimento

```bash
bun install              # dependências, pelo bun.lock
bun run dev              # compila o cliente e sobe o servidor com watch
bun run check            # lint, tipos e testes: obrigatório antes do commit
bun run smoke            # servidor num banco temporário, rotas principais
bun run bench            # latência das rotas e peso da primeira tela
bun run desktop:dev      # janela Tauri (precisa do Rust)
```

Commit convencional em `main` publica a versão sozinho: veja [releases](docs/instalacao.md#atualização-automática-e-releases). Regras para quem contribui, pessoa ou agente: [AGENTS.md](AGENTS.md).

---

## 🚧 Limites conhecidos

- O navegador só toca MP4 e WebM. Em pasta local, MKV, AVI e afins são convertidos se houver [ffmpeg](docs/transcoding.md).
- Google Drive, WebDAV, S3, Dropbox, OneDrive, Jellyfin, Plex e Trakt foram testados contra serviços simulados, não contra contas reais.
- Sem `TMDB_API_KEY` não há capas, trailer, "onde assistir" nem atualização de metadados.
- O app não traz TLS: para abrir fora de casa, o HTTPS é do seu proxy.

Lista completa: [docs/limites.md](docs/limites.md).

---

## 📚 Documentação

| Guia | O que tem |
|---|---|
| [Recursos](docs/recursos.md) | cada recurso em detalhe, com atalhos e rotas |
| [Instalar e atualizar](docs/instalacao.md) | Docker, PWA, Android, TV, desktop, releases |
| [Fontes de vídeo](docs/fontes-de-video.md) | o que cada fonte pede e o que foi testado; uma página por fonte em [`docs/providers/`](docs/providers) |
| [Legendas](docs/legendas.md) | addons, release certo, sincronia pelas falas, segunda legenda |
| [Assistir junto](docs/assistir-junto.md) | convite, limites e como a sala funciona |
| [Telegram](docs/telegram.md) | `api_id`, login por QR code, canais privados, modo bot |
| [Conversão de vídeo](docs/transcoding.md) | ffmpeg, cache e variáveis |
| [Desempenho](docs/desempenho.md) | medições e como repetir |
| [Arquitetura](ARCHITECTURE.md) · [decisões](docs/adr) | mapa do código e o porquê das escolhas |
| [Segurança](SECURITY.md) | modelo de ameaça e como relatar uma falha |

## 📄 Licença

Apache License 2.0. Veja [LICENSE](LICENSE) e [NOTICE](NOTICE).
