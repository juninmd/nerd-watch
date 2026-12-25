# Rodada 2: oportunidades levantadas por 6 revisões paralelas (2026-12-06)

Seis subagentes (modelo haiku, somente leitura) revisaram uma área cada: busca, ficha de título, player, biblioteca/listas/diário, catálogos e performance. Cada achado foi **conferido por mim no código** antes de entrar; os que não foram implementados estão abaixo com o motivo. Nenhum concorrente foi consultado em documentação oficial.

## Implementado (baixo risco, verificado)
| Área | Mudança | Onde |
|---|---|---|
| Catálogos | Erro da primeira página do catálogo de um addon ganha "Tentar de novo" | `addons/addon-browse-page.tsx` |
| Catálogos | Erro de Domínio público/NASA/Commons ganha "Tentar de novo" | `catalog/public-domain-page.tsx` |
| Catálogos (a11y) | "ver tudo" de cada trilho diz qual trilho (`aria-label` começa com o texto visível) | `addons/discover-page.tsx` |
| Ficha | Erro da lista de episódios ganha "Tentar de novo" (só recarrega a temporada) | `catalog/episode-browser.tsx` |
| Biblioteca | "item(ns)" vira plural correto nos avisos de lote e na confirmação de remover | `library/library-page.tsx`, `library-bulk-bar.tsx` |
| Biblioteca (mobile) | Barra do modo seleção quebra linha em vez de estourar | `library/library-bulk-bar.tsx` |
| Diário | Estado vazio ganha ação "Ver biblioteca" | `diary/diary-page.tsx` |
| Performance | `preconnect` ao CDN dos pôsteres (TMDB) e pré-aquecimento do chunk da Biblioteca | `index.html`, `app/routes.tsx` |

## Não implementado
- Busca: foco perdido ao adicionar (trocar `disabled` por `aria-disabled`), ano no rótulo, recentes na paleta, deduplicar entre fontes. Mexem em contratos testados ou têm risco de falso positivo; ficam para um PR próprio.
- Player: Home/End/quadro a quadro, indicador de buffering, PiP na barra minimizada, erro acionável. Home já existe como a tecla `0`; End dispararia o fim e o próximo episódio sem querer; o resto pede teste com vídeo real.
- Ficha: progresso por temporada, aviso de nova aba, hierarquia do botão "Onde assistir" (não confirmei o `variant` padrão).
- Biblioteca: ordenação por coluna na lista (esforço M).
- Performance: `/api/health` duplicado e adiar probes da home: ganho não medido, deixar para quando houver medição.
- Catálogos: falha total do feed aparece como "vazio" e o switch "Visível" repetido por linha.

## Limites da evidência
- Prints com dados de demonstração e respostas simuladas (erro 500 no catálogo, diário vazio) via Playwright.
- O ganho do `preconnect` e do pré-aquecimento **não foi medido**: o sandbox não alcança o CDN do TMDB e os pôsteres da demo são degradês.
- Lighthouse não foi rodado.

## Prints
`catalogo_erro-{1280,390}-{antes,depois}.png`, `diario_vazio-{1280,390}-{antes,depois}.png`, `lote-{1280,390}-{antes,depois}.png`.
