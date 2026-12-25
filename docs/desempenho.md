# Desempenho

[← README](../README.md)

`bun run bench` sobe o servidor real num banco temporário com 2000 títulos (40 mil episódios) e mede por HTTP,
então roda igual em qualquer commit. Os números abaixo comparam o commit anterior à reorganização com o atual,
na mesma máquina (p50 de 200 rodadas por rota):

| Medida | Antes | Depois |
|---|---|---|
| Casca, 1ª visita (HTML + CSS + JS da tela inicial) | 20 requisições, 315,9 kB | 7 requisições, 44,4 kB |
| Casca, revisita | 20 requisições, 315,9 kB | 1 requisição (304), 0 kB |
| `GET /api/calendar` | 37,5 ms | 6,6 ms |
| `GET /api/stats` | 29,1 ms | 16,5 ms |
| `GET /api/library` (2000 itens, 913 kB) | 7,1 ms | 6,9 ms |

No navegador (Chromium, rede limitada a 9 Mbps com 40 ms de latência, mediana de 5 execuções):

| Medida | Antes | Depois |
|---|---|---|
| Primeira pintura (FCP), 1ª visita | 468 ms | 176 ms |
| Primeira pintura (FCP), revisita | 488 ms | 140 ms |
| Requisições até a primeira pintura | 20 | 3 |
| Biblioteca com 2000 títulos pronta | 1701 ms | 1284 ms |
| Imagens pedidas ao abrir a biblioteca | 2561 | 142 |

O que mudou está em [ARCHITECTURE.md](../ARCHITECTURE.md#desempenho-o-que-sustenta-os-números). Para repetir:
`bun run bench` (opções: `--titles N`, `--rounds N`, `--json arquivo`, `--keep` para manter o banco).
