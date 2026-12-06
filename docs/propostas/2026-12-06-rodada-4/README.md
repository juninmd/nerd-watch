# Rodada 4: gêneros de séries TVmaze nas Estatísticas

**Lacuna encontrada** (fluxo real, banco vazio + 8 séries reais da TVmaze, sem chave TMDB): `genres` e `runtime_minutes` ficavam `NULL` para todo título TVmaze. Em Estatísticas, "Gênero mais visto" mostrava "—" / "Sem gêneros no catálogo". Concorrentes (Trakt, Simkl, TV Time) mostram gêneros em qualquer série.

**Mudança**
- Ao adicionar um título TVmaze, grava gêneros e duração típica (`tvmazeShowDetails` → `setCatalogStats`), em segundo plano.
- Na subida do servidor, uma passada única preenche os títulos TVmaze já na biblioteca sem gêneros (série a série, sem rajada).
- Falha da TVmaze não lança e não altera nada; quem já tem gêneros não é refeito.

**Prova (dados reais, mesmo banco)**: `/api/stats` período.gêneros `top: []` → `Drama 2, Crime 1, History 1`.

| | 1280 | 390 |
|---|---|---|
| Antes | `stats-antes-d.png` | `stats-antes-m.png` |
| Depois | `stats-depois-d.png` | `stats-depois-m.png` |

**Limite honesto:** "Tempo assistido" continua 0 h para séries TVmaze: a conta é duração × episódios cadastrados e o app não guarda episódios de séries TVmaze. Fica para uma próxima rodada.
