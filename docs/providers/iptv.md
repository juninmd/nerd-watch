# IPTV (lista M3U)

Cole o link de uma lista M3U/M3U8 em **Canais → Conexões → IPTV** e cada canal da lista vira um item para assistir ao vivo.
**O app não traz nenhuma lista**: o link é seu, fica só no seu banco local e as listas públicas do GitHub (por exemplo as do
projeto iptv-org) servem apenas de teste. Use só listas legais e que você tem direito de assistir.

## O que entende

- `#EXTINF` com `tvg-id`, `tvg-logo`, `group-title` e o nome depois da vírgula. O grupo aparece como segunda linha do item, o logo vira miniatura.
- Streams HLS (`.m3u8` ou endereço sem extensão de vídeo) e vídeo comum (`.mp4`, `.webm`, `.mkv` se o navegador tocar).
- Até **3.000 canais** por lista e 40 MB. Prefira listas por país ou categoria às listas mundiais.
- Não faz: guia de programação (XMLTV), MPEG-TS cru (`.ts` ao vivo) nem RTMP/RTSP; o navegador não toca esses.

## Como toca

1. `GET /api/telegram/channels/:id/items/:messageId/play` busca o canal no servidor e devolve o manifesto **reescrito**:
   cada endereço (variante, segmento, chave, legenda) passa por `GET /api/iptv/hls?t=<token>`.
2. O token é a URL assinada com HMAC e um segredo do processo. O proxy só abre o que um manifesto nosso citou.
3. O cliente usa o HLS nativo (Safari, Chrome recente) ou carrega o **hls.js** sob demanda (Edge/WebView2 do desktop, Firefox).
   Erro fatal tenta de novo 3 vezes e depois avisa que o canal parece fora do ar.

## Segurança

O servidor busca qualquer endereço que a lista aponta, então a barreira de SSRF (`providers/iptv/guard.ts`) vale em **cada salto**,
inclusive redirects: só `http(s)` sem usuário e senha, e só host cujo DNS resolve **somente** para IP público (loopback, rede local,
CGNAT, link-local/metadata e IPv6 equivalentes são recusados). Risco que sobra: DNS rebinding entre a checagem e a conexão.
O link da lista pode levar usuário e senha do provedor na query, por isso ele nunca vira link clicável na tela.

## Homologação (2026-12-20)

Com a lista de um país do iptv-org (410 canais): 15 de 20 canais sorteados abriram o manifesto e o primeiro segmento pelo proxy; os 5 restantes estavam fora do ar ou
bloqueados por região. No navegador, um canal tocou em 1280×720 pelos dois caminhos (HLS nativo e hls.js forçado). A lista não está no repositório.
