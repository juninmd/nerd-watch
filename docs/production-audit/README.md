# Auditoria de prontidão para produção (2026-11-30)

Método: app em build de produção com `bun run seed`, 17 telas em desktop (1280) e celular (390), axe-core (WCAG 2.0/2.1 A/AA + best-practice), console e respostas HTTP ≥ 400, overflow horizontal. `bun run check`: 3033 testes, 0 falhas.

## Achados corrigidos
| Achado | Correção |
|---|---|
| Monograma da home sem arte reprovava contraste (axe, serious) | Iniciais viraram `::after` com `data-initials`; marca d'água decorativa fora do texto lido |
| Ficha de título manual/demo disparava `GET /api/stremio/streams` com id inválido (400 no console) | `TitleStreams` só renderiza com id TMDB numérico |
| Sem política de segurança publicada | `SECURITY.md` |

## Achados abertos (baixo risco)
- `heading-order` na ficha: cartões laterais usam `h3` sem `h2` acima.
- `/watch/<canal inexistente>`: estado de erro sem `h1` (componente compartilhado `RetryState`).

## Veredito
Pode lançar como **app local/self-hosted** (Docker em 127.0.0.1 ou desktop Tauri). Para **exposição pública** falta o que está listado no relatório da thread: validação com credenciais reais (TMDB, Telegram, Drive, Trakt, Jellyfin), seek no MKV convertido e P2P com peers reais.
