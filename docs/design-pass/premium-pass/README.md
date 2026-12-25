# Passe premium: conteúdo antes de painel, ações discretas

Auditoria comparada com apps de streaming e de biblioteca (Nuvio, Plex/Emby, Jellyfin, Infuse via Plezy) e o
que foi aplicado no cliente. As capturas usam o mesmo banco de demonstração (`bun run seed`) e o mesmo Chrome
headless (1440×1000 e 390×844), então a comparação é do desenho.

## O que os concorrentes fazem melhor

| Serviço | O que faz melhor | O que veio para cá |
|---|---|---|
| [Nuvio](https://nuvio.wiki/settings/ui-and-customization) | O início abre em conteúdo; a fila em andamento tem estilos de cartão e "ver tudo"; a ordem das faixas é da pessoa | Início com "Continuar assistindo" logo abaixo do destaque; resumo e saúde das fontes desceram para o fim |
| [Plex/Emby/Infuse](https://community.firecore.com/t/jellyfin-merge-continue-watching-and-up-next/39898) | "Continuar assistindo" mostra o episódio, não só o pôster; a fila fica na primeira dobra | Mesma ordem: a primeira faixa depois do destaque é o que a pessoa deixou pela metade |
| [Plezy](https://apps.apple.com/il/app/plezy-for-plex/id6754315964) | Ações rápidas no cartão aparecem no hover; estado de erro nunca vira lista vazia | "Adicionar à biblioteca" virou ação de vidro sobre a arte, visível no hover/foco e sempre visível no toque |
| [Jellyfin + Moonbase](https://jasontucker.blog/from-plex-to-jellyfin-part-6-rebuilding-the-home-screen) | Faixas do início reordenáveis e ocultáveis | Já existia (`Organizar início`); a ordem padrão agora também é conteúdo primeiro |

## O que mudou

| Arquivo | Mudança |
|---|---|
| `home/home-layout.ts` | Ordem padrão do início: `watching`, `upnext`, `soon`, `foryou`, `year`, `channels`, `addons`, `public`, `status`. A ordem salva pela pessoa continua valendo. |
| `home/home-greeting.ts` | `greetingFor`, `todayLabel` e `homeDigest`: saudação pela hora e resumo do dia, com teste em `tests/client/home-greeting.test.ts`. |
| `home/home-page.tsx` | `h1` virou a saudação ("Boa noite") e o subtítulo virou data + fila ("segunda-feira, 30 de novembro · 3 em andamento · 3 na fila"). Durante o carregamento ou erro, o texto descritivo antigo volta. |
| `home/home-sections.tsx` | `SectionHead` desenha a ação como pílula com seta, igual à dos carrosséis. |
| `catalog/search-add-action.ts` | Estados do atalho de adicionar (`idle`, `busy`, `added`) com rótulo próprio, testados sem DOM. |
| `catalog/search-results.tsx` | O atalho usa esses estados: confirma com ✓ e desabilita depois de adicionar, em vez de repetir o pedido. |
| `styles/title-premium.css` | Ação de vidro no canto da arte, escondida no hover-off, sempre visível em `(hover: none)`. `.search-hit` virou grade: o cartão é um `<button>` (inline-block) e encolhia até o texto mais longo, deixando pôsteres de larguras diferentes na mesma fileira. |
| `styles/components.css` | O título do cartão reserva duas linhas, e o fato embaixo (ano, nota, episódio) fica na mesma altura em toda a fileira. |
| `styles/calendar.css` | Os três filtros da Agenda ficam na mesma linha no desktop (pílulas curtas), em vez de três faixas de largura inteira. |
| `styles/layout.css` | Pílula de ação compartilhada entre seção e carrossel; em tela estreita com toque a pílula some para o título da faixa não quebrar (as abas principais levam ao mesmo destino). |

## Antes e depois

Início, desktop:

| Antes | Depois |
|---|---|
| ![Início antes](./antes-inicio.webp) | ![Início depois](./depois-inicio.webp) |

Início, celular:

| Antes | Depois |
|---|---|
| ![Início no celular antes](./antes-inicio-mobile.webp) | ![Início no celular depois](./depois-inicio-mobile.webp) |

Agenda, desktop (três faixas de filtro → uma linha):

| Antes | Depois |
|---|---|
| ![Agenda antes](./antes-agenda.webp) | ![Agenda depois](./depois-agenda.webp) |

Busca, desktop — o selo roxo fixo saiu; a ação aparece no hover/foco e a fileira passou a ter pôsteres da mesma largura:

| Antes | Depois |
|---|---|
| ![Busca antes](./antes-busca.webp) | ![Busca depois](./depois-busca.webp) |

Busca, celular — vidro compacto e sempre visível no toque:

| Antes | Depois |
|---|---|
| ![Busca no celular antes](./antes-busca-mobile.webp) | ![Busca no celular depois](./depois-busca-mobile.webp) |

## Verificação

- `bun run check` → lint + `tsc --noEmit` + `bun test`: 3048 testes, 0 falhas.
- `bun run build:client` → 86 chunks, CSS 338,1 kB (281,1 kB em brotli).
- `bun run smoke` → `smoke test ok` (rotas principais, cache e brotli dos estáticos).
- Capturas: Chrome headless com `Emulation.setDeviceMetricsOverride` (1440×1000 e 390×844 com toque), banco de
  demonstração do `bun run seed`, relógio fixo em 30/11/2026 21:40 para as cores e a data não mudarem entre as
  duas capturas.

## Deliberadamente de fora

- **Barra de progresso no pôster**: o DTO da biblioteca só tem temporada/episódio, sem total de episódios nem
  fração assistida. Mostrar uma barra inventada seria pior que não ter; entra quando o servidor expuser a fração.
- **Estado vazio sem borda tracejada**: o tracejado vem do `EmptyState` do Sonido. Pela ADR 0007 a peça muda no
  Sonido, não vira override local; fica registrado como pendência de lá.
- **Barra de filtros da biblioteca em gaveta no celular**: exige um padrão de "Filtros" com contagem, que também
  falta no Sonido. Hoje os filtros quebram em linhas, sem overflow horizontal.
