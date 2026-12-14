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

## Plex (Plex Pass)

O webhook do Plex só existe no plano pago. Em Configurações > Webhooks do Plex, adicione
`http://127.0.0.1:7799/api/scrobble/plex` (o Plex na mesma máquina do nerd-watch). O app usa só `media.scrobble`
(item passou de 90% assistido) e casa como no Jellyfin: filme pelo id TMDB do `Guid` (ou pelo nome), episódio pelo
nome da série (`grandparentTitle`), `parentIndex` e `index`. O marcador só avança.

- O Plex não deixa configurar cabeçalho: com `ACCESS_TOKEN` ligado, o pedido do Plex não autentica. Use o webhook
  com o servidor em localhost sem token, ou encaminhe por um proxy que injete o `Authorization`.
- Os nomes dos campos seguem o formato público do Plex e não foram conferidos contra um servidor real.

Emby (Emby Premiere) segue de fora.
