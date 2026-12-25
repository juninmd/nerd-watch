# AGENTS.md

Nerd Watch: catálogo local-first de filmes, séries e mídia de domínio público. Tudo fica em `data/nerd-watch.db` (SQLite); nada vai para servidores próprios. Mapa do código e receitas de "onde ponho X": [ARCHITECTURE.md](ARCHITECTURE.md). Leia antes de criar arquivo.

## Stack

- Bun, TypeScript, Hono, SQLite (`bun:sqlite`). Desktop via Tauri (`src-tauri/`); cascas finas em `android/` e `tizen/`.
- Cliente em React com o [Sonido](https://github.com/juninmd/sonido) (`@juninmd/sonido`), sem outra lib de UI (ADR 0007). Tailwind v4 só para utilities, sem preflight (`@layer theme, base, sonido, components, utilities;` em `styles.css`).
- Catálogo: TMDB (requer `TMDB_API_KEY`), TVmaze, AniList, Internet Archive e Wikimedia Commons (sem chave). Addons do Stremio só por link colado (`docs/providers/stremio-addons.md`).

## Comandos

```bash
bun install --frozen-lockfile
bun run dev            # build do cliente + servidor com watch, em http://localhost:7799
bun run build:client   # rode de novo se mudou o cliente: o watch só vê o servidor
bun run check          # lint + tipos + testes (~20 s): obrigatório antes de commit
bun test tests/client/routes.test.ts   # um arquivo só, enquanto trabalha
bun run smoke          # servidor de pé e rotas principais, com cache e brotli (precisa de build:client)
bun run bench          # latência das rotas (--titles N, --json arquivo)
DB_PATH=/tmp/demo.db bun run seed      # catálogo fictício; sem DB_PATH grava no banco real de quem roda
```

## Estrutura

- `src/client/<feature>/`: tela (`*-page.tsx`), peças e lógica pura da feature. Rotas em `src/client/app/routes.tsx`.
- `src/client/api/<domínio>.ts`: chamadas HTTP tipadas. `src/client/ui/`: peças genéricas.
- `src/server/routes/` (HTTP) → `src/server/repo/` (SQL) → `src/server/<domínio>/` (regra pura).
- `tests/client`, `tests/server`, `tests/shared` e `tests/scripts` espelham o código.
- `docs/adr/`: decisões. `docs/providers/`: uma página por fonte. `docs/*.md`: guias de uso, ligados no fim do README.

## Convenções

- Lógica sem DOM vai em módulo próprio, com teste. O arquivo que toca o DOM só liga as pontas.
- Controles (botão, campo, diálogo, menu, gráfico) vêm do Sonido. Peças de cinema (destaque, trilho, topo, barra inferior) são do app e existem **uma vez só** em `src/client/ui/` ou `src/client/app/`: antes de criar outra, use a que existe (ADR 0011).
- Dado externo nunca entra por `dangerouslySetInnerHTML`. Segredo de fonte nunca volta para o navegador.
- Arquivos curtos e de um assunto só (a maioria tem menos de 300 linhas). Passou disso, divida por responsabilidade.
- Comentários explicam o porquê, em pt-BR. Nomes de arquivo em kebab-case; telas terminam em `-page.tsx`.
- SQL só em `src/server/repo/`. Migração sempre idempotente (`IF NOT EXISTS` ou checagem de coluna).
- Recurso novo: uma linha em `docs/recursos.md`. O README só muda se a primeira impressão mudar.

## Provas e prints

O README só afirma o que foi medido. Mudou um número? Rode de novo e atualize README e `docs/evidence/medicoes.txt` com o commit.

```bash
bun run check                             # contagem de testes no fim da saída
bun run build:client && bun run bench     # latência e peso da 1ª tela (sem build:client a casca sai 0 kB)
export DB_PATH=/tmp/nw-prova.db TMDB_API_KEY= TORRENT_ENABLED=false PORT=17933
bun run seed && bun src/server/index.ts   # servidor com o catálogo fictício, para os prints
```

- Prints do README: `.github/assets/screenshots/*.webp` (1440 px e 390 px, tema escuro). Só obra em domínio público ou de licença livre, sem cartaz de terceiro. Evidência de PR: `docs/evidence/<assunto>/`.
- De 15 a 26 de dezembro (e em outras datas de `src/client/app/season.ts`) a tela tem enfeite caindo: fixe o relógio do navegador ou use `prefers-reduced-motion` para comparar capturas.
- O seed não traz capas nem trailer. Não afirme que viu trailer, elenco ou "onde assistir" sem uma `TMDB_API_KEY` real.
- O que está como "NÃO CONFIRMADO" em `docs/propostas/2026-12-20-substituir-netflix/` não vira afirmação no README. Não mediu na sessão? Escreva "não medido".

## Gotchas

- `data/` é gitignored: o banco local nunca entra no repo.
- `feat:`, `fix:`, `perf:` e `refactor:` em `main` publicam versão e instalador; `docs:`, `test:`, `chore:` e `ci:` não publicam. Título de squash fora do padrão publica patch.
- O servidor recusa `Host` que não seja loopback: teste por `127.0.0.1` ou `localhost`, ou ligue `ACCESS_TOKEN`.
- Os títulos `demo-*` do seed abrem com "dados salvos": sem chave, a ficha vem do banco, não da TMDB.

<!-- base-actions-main-policy -->
## GitHub Actions — padrão obrigatório (@main)

- Referencie as actions internas sempre pelo branch, nunca por SHA:
  - `uses: juninmd/base-actions/<action>@main`
  - `uses: juninmd/base-actions/.github/workflows/<arquivo>.yml@main`
- Não fixe `@<sha>` em `juninmd/base-actions`: a atualização é centralizada no
  `main` e passa a valer no próximo run.
- PRs cujos checks não iniciam por billing/spending limit são mesclados pelo bot central
  `juninmd/base-actions/.github/workflows/auto-merge-billing-blocked.yml`.
  Para impedir o merge automático de um PR, aplique a label `do-not-merge`.
