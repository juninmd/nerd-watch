# Fontes de vídeo

[← README](../README.md)

Cada fonte é configurada em **Conexões** (ou no `.env`) e adicionada em **Canais**. Segredos ficam só no
`.env` (modo 0600) e nunca voltam para o navegador; a reprodução passa por um proxy no servidor.

| Fonte | Precisa de | Detalhes |
|---|---|---|
| Google Drive | OAuth (client ID/secret próprios) | [ADR](adr/0001-google-drive-como-fonte.md) |
| Pasta local | `LOCAL_MEDIA_DIRS` no `.env` (somente leitura pela UI) | [docs](providers/local.md) |
| WebDAV (Nextcloud, NAS) | URL, usuário e senha | [docs](providers/webdav.md) |
| S3 compatível (AWS, MinIO, B2, R2) | endpoint, região, chaves | [docs](providers/s3.md) |
| Dropbox | app key (OAuth PKCE, sem secret) | [docs](providers/dropbox.md) |
| OneDrive pessoal | Application ID (OAuth PKCE, sem secret) | [docs](providers/onedrive.md) |
| Jellyfin / Emby | URL e chave de API | [docs](providers/jellyfin.md) |
| Plex | URL e token | [docs](providers/plex.md) |
| PeerTube | nada | [docs](providers/peertube.md) |
| YouTube (só embed) | nada | [docs](providers/youtube.md) |
| Dailymotion (só embed) | nada | [docs](providers/dailymotion.md) |
| IPTV (lista M3U que você cola; HLS ao vivo) | nada | [docs](providers/iptv.md) |
| Internet Archive (coleção) | nada | [docs](providers/archive-collection.md) |
| Domínio público (Archive + Wikimedia Commons + NASA + PeerTube com licença CC) | nada | [docs](providers/public-domain.md) |
| Addons do Stremio | link do manifest (colado por você, ou `ADDON_MANIFEST_URLS`) | [docs](providers/stremio-addons.md) |
| Torrent (magnet / `.torrent` colado) | nada | [docs](providers/torrent.md) |

Catálogos e sincronização: [TVmaze](providers/tvmaze.md), [AniList](providers/anilist.md),
[Trakt](providers/trakt.md), [scrobble do Jellyfin](providers/scrobble.md) e [progresso no servidor](providers/progress-sync.md).

**Formatos que o navegador não toca (MKV, AVI, MOV, TS, WMV, FLV, MPEG) em pasta local:** com o ffmpeg instalado
(ou `FFMPEG_PATH`), o app copia o vídeo para MP4 quando ele já é H.264 (remux, sem perda) ou transcodifica para H.264
em tempo real quando não é (HEVC, 10 bits, MPEG-4, entrelaçado). Sem ffmpeg, esses arquivos continuam sem tocar e a
tela mostra o motivo. O selo no vídeo indica o caminho usado. Variáveis, limites e segurança em
[docs/transcoding.md](transcoding.md); decisão em [ADR 0002](adr/0002-conversao-com-ffmpeg.md).

> **Honestidade sobre o que foi testado:** pasta local, PeerTube, YouTube, TVmaze e AniList foram
> exercitados contra o serviço real. Google Drive, WebDAV, S3, Dropbox, OneDrive, Jellyfin, Plex e Trakt
> só contra serviços simulados e a documentação oficial — exigem conta/servidor, então o primeiro uso
> real é a validação. Cada doc lista o que não foi confirmado.
> **Torrent** tem importação por `.torrent` verificada de verdade, mas a reprodução ponta a ponta não foi
> provada: itens que dependem de *web seeds* (comum na Internet Archive) não tocam por esta fonte porque
> ela descarta web seeds de propósito — veja [a doc](providers/torrent.md).

## Torrent na tela

As duas capturas são de uma versão anterior da interface; o painel é o mesmo, o visual mudou.

Streaming P2P de um item de domínio público — `House on Haunted Hill` (1959), tocando direto do
torrent da Archive, com escolha do derivado e estatísticas de peer:

| Painel P2P | Tocando do torrent |
|---|---|
| ![Card "assistir por P2P" no detalhe do título](screenshots/p2p-painel.png) | ![Filme tocando via torrent, com 5 peers e 2 MB/s](screenshots/p2p-tocando.png) |

## Provas de ponta a ponta

Com o servidor rodando em outra aba, a PoC do streaming por torrent confere de ponta a ponta
(abertura, escolha do arquivo, `206` com `Content-Range`, seek e o recorte de segurança):

```bash
bun run poc:torrent                        # usa Sita_Sings_the_Blues (domínio público)
bun run poc:torrent -- house_on_haunted_hill_ipod
```

E a das legendas, que confere o caminho sem chave nenhuma contra o addon real:

```bash
bun run poc:subtitles                      # usa tt0111161 (filme)
bun run poc:subtitles -- tt0944947 tv      # série
```
