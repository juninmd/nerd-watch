# 0010. Importar o MyAnimeList resolvendo o `idMal` pelo AniList

**Status:** proposta aceita pelo dono em 2026-12-14 ("implemente tudo")

## Contexto
O importador de MAL lia o XML, mas o resolvedor padrão não casava nada: o repositório não guardava `idMal` e todas as
entradas voltavam como "sem correspondência". O README listava a consulta ao AniList pelo `idMal` como próximo passo, com ADR.

## Decisão
Resolver online, no momento da importação: um lote de até 50 ids por chamada ao AniList (`idMal_in`), criando o título
`anilist` do catálogo para quem voltar. Sem tabela nova e sem coluna `mal_id`.

## Alternativas consideradas
- **Coluna `mal_id` em `titles`:** só ajudaria quem já adicionou o anime pelo app; a lista do MAL costuma ter centenas de obras novas.
- **Casar por nome:** chuta; o repositório decidiu não chutar.
- **Tabela preenchida pelo usuário:** trabalho manual para centenas de linhas.

## Consequências
- Importar exige rede e consome o limite de 30/min do AniList (142 entradas gastam 3 chamadas).
- Falha parcial é explícita (`resolveIncomplete`) e a reimportação é idempotente.
- Entradas adultas ou sem `idMal` no AniList continuam sem correspondência.
