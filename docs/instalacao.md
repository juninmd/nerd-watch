# Instalar e atualizar

[← README](../README.md)

## Docker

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

## Como app no navegador, no Android e na TV

No Chrome/Edge, abra `http://localhost:7799` e use **Instalar nerd-watch** na barra de endereço. O app
abre em janela própria, sem a barra do navegador.

**No Android (APK):** o app nativo está em [`android/`](../android/README.md): uma casca com WebView que abre o seu
servidor (a primeira tela pede o endereço), com tela cheia em paisagem, tela ligada durante o vídeo e download do CSV.
O servidor roda no seu computador ou servidor caseiro (não há servidor dentro do celular), e o celular precisa alcançá-lo
com `ACCESS_TOKEN` (ver [Expondo fora do localhost](../README.md#-expondo-fora-do-localhost)). O CI gera o APK de debug como artefato
(workflow *Android*). Sem APK, vale o PWA: no Chrome do Android, **Instalar app** põe o ícone na tela inicial, com
atalhos (Biblioteca, Agenda, Explorar) no toque longo, tela cheia em paisagem e controle pela tela de bloqueio.

**Ver na Smart TV:** botão de transmitir do player.
- *Enviar para a TV*: o servidor acha TVs DLNA na rede dele e toca direto, com o celular virando controle remoto
  (pausa, salto, posição). Exige que o servidor e a TV estejam no mesmo Wi-Fi.
- *QR Code / link*: abre o vídeo no navegador de qualquer TV.
- *App completo na TV*: abra o endereço do servidor na TV e o **modo TV** liga sozinho: letras maiores e tudo pelo controle
  (setas, OK, Voltar, Play/Pause), com o vídeo em tela inteira. Em TVs Samsung, instale a casca de [`tizen/`](../tizen/README.md)
  para as setas chegarem ao app. Dá para forçar em **Ajustes → Modo TV** ou com `?tv=1`. Vídeos de embed (YouTube) seguem
  com os controles do próprio site.
- *Espelhar a tela*: em **Smart View / Transmitir tela** do Android, a tela cheia em paisagem ocupa a TV inteira.

- O service worker (`/sw.js`) guarda **só a casca** (HTML, JS, CSS e ícones). Ele é registrado apenas em
  contexto seguro (`localhost`, ou https), que é onde o browser o aceita.
- Estratégia rede primeiro: com internet, a casca vem sempre atualizada; sem internet, a última versão
  baixada abre. O cache é `nerd-watch-shell-<versão>`, e versões antigas são apagadas no `activate`.
- **Nunca** entram no cache: `/api/*`, vídeo/áudio/legenda e qualquer requisição com `Range`. Lista, progresso,
  catálogo e reprodução continuam exigindo o servidor no ar; o offline vale só para a interface.
- Ícones em `src/client/pwa/`: SVG, mais PNG de 192 e 512 px (com versão *maskable*). O `apple-touch-icon` que o iOS
  procura ainda não está ligado no `index.html`.

## App desktop (Tauri)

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
  Arquitetura e limites: [ADR 0006](adr/0006-desktop-ipc-frontend-embutido.md) e
  [ADR 0005](adr/0005-desktop-sidecar.md).
- Dev (sem instalar) continua rodando `bun src/server/index.ts` do repositório; `NERD_WATCH_DIR`
  força esse modo e `bun run dev` mantém o app web igual.
- Saída do servidor no app empacotado: `.cache/desktop.log` na pasta de instalação.
- Fechar a janela derruba o worker.
- Dados do usuário (SQLite e torrents) ficam em `%LOCALAPPDATA%`, fora do que o update substitui.
- `desktop:build` assina o artefato de update: defina `TAURI_SIGNING_PRIVATE_KEY` e
  `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` (a chave fica em `~/.tauri/`, nunca no repositório).

## Atualização automática e releases

O app instalado checa `releases/latest/download/latest.json` no boot e, se houver versão nova
assinada, mostra um diálogo com a versão disponível e a instalada — baixar e reiniciar só acontece
se a pessoa aceitar; "Depois" mantém a versão atual até o próximo boot (o servidor Bun é derrubado
antes de instalar). Erro de rede só aparece em
`.cache/desktop.log` - o app segue na versão atual. Regras e limites: [ADR 0004](adr/0004-auto-update-tauri.md).

Quem publica é o workflow [`.github/workflows/release.yml`](../.github/workflows/release.yml), sem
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
