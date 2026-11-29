# Scrobble do Jellyfin

Quando você termina um filme ou episódio no Jellyfin, o nerd-watch marca na biblioteca: filme vira "assisti" e
série avança o marcador "onde parei" (nunca volta, então rever um episódio antigo não bagunça o progresso).

## Configurar

1. No Jellyfin, instale o plugin **Webhook** (catálogo oficial, grátis) e adicione um destino **Generic**.
2. URL: `http://127.0.0.1:7799/api/scrobble/jellyfin` (o Jellyfin na mesma máquina do nerd-watch).
3. Marque só **Playback Stop** e, em tipos de item, **Movies** e **Episodes**.
4. Se você liga `ACCESS_TOKEN`, adicione o cabeçalho `Authorization` com `Bearer <seu token>`.
5. Template:

```json
{
  "NotificationType": "{{NotificationType}}",
  "PlayedToCompletion": "{{PlayedToCompletion}}",
  "ItemType": "{{ItemType}}",
  "Name": "{{Name}}",
  "Year": "{{Year}}",
  "Provider_tmdb": "{{Provider_tmdb}}",
  "SeriesName": "{{SeriesName}}",
  "SeasonNumber": "{{SeasonNumber}}",
  "EpisodeNumber": "{{EpisodeNumber}}"
}
```

## Como casa

- **Filme:** pelo id TMDB; sem ele, pelo nome (e ano) entre os filmes que já estão na biblioteca.
- **Episódio:** o plugin não manda o id da série, então casa pelo nome da série entre as séries da biblioteca
  (sem acento, caixa, pontuação nem "(2017)"). Nome repetido ou fora da biblioteca é ignorado, nunca adivinhado.

A resposta é sempre 200 com `{"status":"marked"}` ou `{"status":"ignored","reason":...}`, para o plugin não reenviar.

Plex e Emby têm webhook só no plano pago (Plex Pass, Emby Premiere), por isso ficaram de fora.
