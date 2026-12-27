# IPTV (servidor Xtream e lista M3U)

Duas formas de entrar, as duas no cartão **IPTV** de **Conexões**:

1. **Servidor com usuário e senha** (padrão Xtream Codes, o que a maioria dos provedores entrega): servidor, usuário e senha, ou o link
   completo que o provedor mandou (`get.php?username=…&password=…`, ou o endereço com `usuário:senha@` antes do servidor). **Testar conexão** mostra se a conta está ativa,
   a validade e quantas telas ao mesmo tempo; as categorias de **TV ao vivo** e **Filmes** aparecem com a contagem, é só marcar o que quer e **Adicionar**.
   Cada tipo vira um canal do app (`servidor · TV ao vivo`, `servidor · Filmes`).
2. **Lista M3U/M3U8**: cole o link e cada canal da lista vira um item.

Ao vivo toca em HLS (`.m3u8`): o padrão dos painéis é MPEG-TS cru, que o navegador não toca, então o app pede `.m3u8` (também troca `.ts` por `.m3u8` em
listas M3U no formato Xtream). Filmes tocam em MP4/WebM/MOV; os em MKV/AVI ficam de fora e o cartão diz quantos. Canais que exigem `Referer` ou
`User-Agent` (`http-referrer`/`http-user-agent` e `#EXTVLCOPT`) recebem os mesmos cabeçalhos, inclusive nos segmentos.

Não faz ainda: séries (Xtream `get_series`), guia de programação (EPG), favoritos por canal e catch-up.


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
O link da lista, o usuário e a senha do provedor ficam só no banco local (no `handle` do canal e no endereço de cada item, que vão junto no backup): trate o arquivo de backup como segredo.
Eles nunca viram link clicável na tela nem aparecem em mensagem de erro.

## Homologação (2026-12-20)

Com a lista de um país do iptv-org (410 canais): 15 de 20 canais sorteados abriram o manifesto e o primeiro segmento pelo proxy; os 5 restantes estavam fora do ar ou
bloqueados por região. No navegador, um canal tocou em 1280×720 pelos dois caminhos (HLS nativo e hls.js forçado). A lista não está no repositório.
