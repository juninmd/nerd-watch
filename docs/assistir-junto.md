# Assistir junto

[← README](../README.md)

Assista o mesmo vídeo com um amigo em outra casa, no mesmo ponto, com chat ao lado.

- **Abrir:** no player, o botão de duas pessoas ("Assistir junto") pede o seu nome e gera o convite. "Copiar
  convite" copia o link para mandar por mensagem.
- **Quem recebe** abre o link, digita o nome e entra. Ele vê **só aquele vídeo e o chat**: a biblioteca, as fontes
  e o resto do app continuam fechados para ele. O convite vale enquanto a sessão estiver aberta.
- **Sincronia:** play, pausa, pulo e velocidade de qualquer pessoa valem para todos, e o chat avisa quem fez
  ("Beto pausou"). Quem entra no meio cai no ponto em que a sala está. Na bancada, os dois vídeos ficaram a menos
  de 0,2 s um do outro.
- **Acaba quando** você encerra, troca de vídeo ou fecha o app; também quando o seu aparelho fica 10 min sem falar
  com o servidor, depois de 30 min parada ou com 8 h aberta. Quem entrou e some por 2 min sai da lista (recarregar a
  página mantém a pessoa na sala). Até 3 sessões ao mesmo tempo, 8 pessoas por sessão, nomes diferentes.
- **Que vídeos dá para chamar alguém:** torrent, Telegram, pasta local e Drive (inclusive convertidos pelo ffmpeg) e
  vídeos https de outros sites. Se o link https é de um serviço com a sua conta (debrid, por exemplo), quem entrar
  recebe esse link; o app avisa antes de abrir a sessão.
- **Precisa do acesso remoto ligado** (`ACCESS_TOKEN` e HTTPS, ver [Expondo fora do localhost](../README.md#-expondo-fora-do-localhost)):
  o amigo precisa alcançar o seu servidor. Em `localhost` o app avisa que o link só funciona neste aparelho.
- **Como funciona:** a sala vive na memória do servidor (reiniciar encerra todas). O segredo do convite fica
  depois do `#` do link, que não vai para logs. Ao entrar, o convidado ganha um cookie que só abre o caminho exato
  do vídeo da sala (só rotas que entregam vídeo entram na lista, nunca backup ou biblioteca), e uma chave que só
  serve para aquela sala. Cada aparelho pergunta ao servidor a cada segundo
  o que mudou (sem WebSocket, porque o app desktop fala com o servidor por IPC).

Não funciona ainda:

- Vídeos HLS, players embutidos (YouTube e afins) e arquivos que só existem neste aparelho.
- Abrir a sessão pelo **app desktop**: o convidado não alcança o servidor embutido. Abra pelo navegador.
- O convidado não recebe as legendas do anfitrião.
- Ninguém espera quem está carregando: se a internet de um engasgar, ele é puxado de volta para o ponto da sala.
