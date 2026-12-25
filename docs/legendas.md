# Legendas

[← README](../README.md)

A busca usa o **protocolo de addons do Stremio**, que é a parte reaproveitável daquele app: o addon
publica um `/manifest.json` e responde `GET {base}/subtitles/{movie|series}/{id}.json`. Um único
adaptador, em `providers/subtitles/stremio-addon.ts`, dá acesso a várias fontes sem scraper próprio.

O padrão é o addon oficial `https://opensubtitles-v3.strem.io` e **não exige chave nem cadastro** —
a `OPENSUBTITLES_API_KEY` virou opcional e só soma como segunda fonte. Para acrescentar outra fonte,
basta apontar `SUBTITLE_ADDONS` para ela.

Duas coisas que valem saber:

- O protocolo só responde por **id do IMDb** (`idPrefixes: ["tt"]`). Quando a página já sabe o IMDb
  (séries da TVmaze, itens de addon), o player e o painel mandam esse id direto; senão a busca traduz
  o id da TMDB (`tmdbExternalIds`, que precisa de `TMDB_API_KEY`). Sem nenhum dos dois, o menu avisa
  "Não achamos o IMDb deste título".
- O download passa por um **proxy do próprio app** (`/api/subtitles/file`). O cliente manda fonte +
  id, nunca a URL de destino: o servidor reencontra a legenda numa busca cacheada e só fala com
  hosts que estão em `SUBTITLE_ADDONS`. Sem isso o endpoint seria um proxy aberto.

**Release certo:** quando o stream informa o nome do arquivo (`behaviorHints.filename`) e o tamanho (`videoSize`), a busca manda os dois ao addon (`/subtitles/{tipo}/{id}/filename=…&videoSize=….json`, extras do protocolo) e põe antes, dentro de cada idioma, a legenda cujo release se parece com o arquivo (1080p, BluRay, grupo). O `videoHash` ainda não é enviado.

**Alinhar por outra legenda:** no menu de legendas, "Alinhar pelos tempos de…" compara quando cada fala começa na legenda em exibição e na escolhida como referência (por exemplo a que o próprio stream publica) e aplica o deslocamento que mais as faz coincidir (janela de ±60 s). Sem concordância clara, recusa e mantém como está. Não usa o áudio.

**Legenda automática:** sem idioma escolhido, a legenda liga sozinha no idioma do aparelho (`pt-BR` busca brasileira primeiro e aceita a de Portugal se não houver). Quem desliga pelo menu ou pela tecla `c` não a vê voltar sozinha (`nw.captions.auto`).

**Sincronia pelas falas:** com a legenda na tela, o player ouve o áudio do próprio vídeo (`captureStream`, que copia o som sem desviá-lo) e mede a energia na faixa da voz a cada 100 ms. Depois de 60 s ouvidos, compara quando há voz com quando a legenda mostra texto e procura o deslocamento de até ±30 s que mais os faz coincidir. Só aplica quando dois palpites seguidos concordam e as duas metades do que foi ouvido apontam o mesmo lugar; legenda de outro corte não vira ajuste (desiste após 15 min). Mexer no atraso à mão para a sincronia neste vídeo. Roda no aparelho, sem serviço externo; funciona em navegadores Chromium (no Firefox e no Safari o menu avisa que não dá). Interruptor "Sincronizar pelas falas" no menu (`nw.captions.speech`).

**Segunda legenda:** no menu, "Segunda legenda (para estudar idiomas)" mostra outra legenda ao mesmo tempo, menor e em azul-claro acima da principal, alinhada a ela pelos tempos das falas. O idioma fica guardado (`nw.captions.second`) e volta no próximo vídeo.

**Sincronia manual:** no player, `[` e `]` (ou `z` e `x`) adiantam e atrasam a legenda em 0,1 s; `{` e `}` em 0,5 s. O ajuste fica guardado no navegador por título e episódio (`nw.captions.offsets`, até 200 itens) e volta sozinho na próxima vez.

A busca de legenda usa só `subtitles`; a tela **Addons** (abaixo) é que expõe `catalog`, `meta` e
`stream` — nada é instalado nem descoberto sozinho, e o app não indexa catálogo nenhum.

O servidor valida `Host` (bloqueia DNS rebinding) e `Origin` em métodos que mudam estado (bloqueia CSRF),
no mesmo padrão de segurança usado no manga-lens.
