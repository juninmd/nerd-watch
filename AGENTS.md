# AGENTS.md

Nerd Watch: catálogo local-first de filmes, séries e mídia de domínio público. Tudo fica em `data/nerd-watch.db` (SQLite); nada vai para servidores próprios. Mapa do código e receitas de "onde ponho X": [ARCHITECTURE.md](ARCHITECTURE.md). Leia antes de criar arquivo.

## Stack

- Bun, TypeScript, Hono, SQLite (`bun:sqlite`). Cliente em React com os componentes do [Sonido](https://github.com/juninmd/sonido) (`@juninmd/sonido`), sem outra lib de UI (ADR 0007). Tailwind v4 só para utilities (`@layer theme, base, sonido, components, utilities;` em `styles.css`; sem preflight). Desktop via Tauri (`src-tauri/`).
- Catálogo: TMDB (requer `TMDB_API_KEY`), Internet Archive (coleções de domínio público e licença livre marcada), Wikimedia Commons (sem chave). Addons do Stremio só por link colado (`docs/providers/stremio-addons.md`).

## Comandos

```bash
bun run dev            # build do cliente + servidor com watch
bun run build:client   # rode de novo se mudou o cliente
bun run check          # lint + tipos + testes (obrigatório antes de commit)
bun run smoke          # servidor de pé e rotas principais, com cache e brotli
bun run bench          # latência das rotas (--titles N, --json arquivo)
bun run seed           # catálogo fictício para ver a interface com dados
```

## Estrutura

- `src/client/<feature>/`: tela (`*-page.tsx`), peças e lógica pura da feature. Rotas em `src/client/app/routes.tsx`.
- `src/client/api/<domínio>.ts`: chamadas HTTP tipadas. `src/client/ui/`: peças genéricas.
- `src/server/routes/` (HTTP) → `src/server/repo/` (SQL) → `src/server/<domínio>/` (regra pura).
- `tests/client`, `tests/server`, `tests/shared` espelham `src/`.
- `docs/adr/`: decisões de arquitetura. `docs/providers/`: uma página por fonte.

## Convenções

- Lógica sem DOM vai em módulo próprio, com teste. O arquivo que toca o DOM só liga as pontas.
- Controles (botão, campo, diálogo, menu, gráfico) vêm do Sonido. Peças de cinema (destaque, trilho, topo, barra inferior) são do app e existem **uma vez só** em `src/client/ui/` ou `src/client/app/`: antes de criar outra, use a que existe (ADR 0011). Dado externo nunca entra por `dangerouslySetInnerHTML`.
- Arquivos curtos e de um assunto só (a maioria tem menos de 300 linhas). Passou disso, divida por responsabilidade.
- Comentários explicam o porquê, em pt-BR. Nomes de arquivo em kebab-case; telas terminam em `-page.tsx`.
- SQL só em `src/server/repo/`. Migração sempre idempotente (`IF NOT EXISTS` ou checagem de coluna).

## Provas e como reproduzir

O README ("Por que usar") só afirma o que estes comandos mostram. Rode da raiz, com um banco temporário, e atualize README e `docs/evidence/` se um número mudar.

```bash
bun run check                                       # testes, lint e tipos: contagem no fim da saída
bun run build:client && bun run bench               # latência das rotas e peso da 1ª tela (sem build:client a casca sai 0 kB)
export DB_PATH=/tmp/nw-prova.db TMDB_API_KEY= TORRENT_ENABLED=false PORT=17933
bun run seed && bun src/server/index.ts &           # servidor com o catálogo fictício
# prints: Playwright (chromium), deviceScaleFactor 1, 1280 e 390 px, rotas #/ , #/library e #/title/tmdb/tv/demo-mare-alta
```

- Prints ficam em `docs/evidence/*.webp` (WebP q82, uma tela por arquivo, menos de 50 kB cada); a saída de `check` e `bench` fica em `docs/evidence/medicoes.txt` com o commit medido.
- O seed não traz capas nem trailer: a prévia do trailer não foi vista rodando com um trailer real (só com a ficha TMDB simulada). A prateleira "Da sua fila, pra hoje" foi vista com os gêneros do seed. Não afirme o contrário sem `TMDB_API_KEY` real.
- O comparativo com o mercado sai de `docs/propostas/2026-12-20-substituir-netflix/`; o que lá está como "NÃO CONFIRMADO" não vira afirmação no README.
- Não escreva número que você não mediu na sessão. Marque "não medido".

## Gotchas

- `data/` é gitignored: o banco local nunca entra no repo.
- Dúvida sobre onde algo mora? Consulte `ARCHITECTURE.md` antes de criar arquivo.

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
