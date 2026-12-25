# 0013. Início como vitrine: pergunta, em alta e capas sem texto

**Status:** aceita (2026-12-25)

## Contexto
O Início só mostrava o que a pessoa já tinha. O dono do app trouxe uma referência: uma pergunta no topo, arte que desce até a primeira prateleira, capas pequenas com a duração e um Top 10 com números gigantes.

## Decisão
- **Em alta** vem de `GET /api/trending`: ranking da semana da TMDB com chave; sem ela, populares do Cinemeta. O texto só diz "da semana" no primeiro caso.
- **Destaque:** até três títulos em andamento abrem a lista, e o em alta que a pessoa não tem completa seis lugares.
- **Capas sem nome** (`bare`) só nas prateleiras de vitrine; o nome continua no botão para leitor de tela e volta à vista quando não há capa.
- **Botão principal em âmbar** só no destaque do Início. Muda o ponto do ADR 0011 que reservava o âmbar a progresso e item atual.
- **Menu lateral da referência fica de fora:** já foi reprovado neste app (ADR 0011). Os destinos continuam no topo.

## Consequências
- O servidor passa a chamar `cinemeta-catalogs.strem.io` e, sem chave, até dez buscas na TVmaze (cache de 6 h e 24 h).
- "Continuar assistindo" e "Em andamento" viraram duas seções em "Organizar início". Quem tinha escondido a antiga volta a ver "Continuar assistindo".
- Voltar atrás é reverter a PR: não há migração nem dado novo no banco.
