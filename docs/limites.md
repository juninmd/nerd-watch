# Limites conhecidos

[← README](../README.md)

- **Desktop via Tauri** em `src-tauri/`: o cliente React vai embutido (`frontendDist: ../public`), o
  servidor Bun roda como sidecar e as chamadas `/api/*` passam por IPC (`api_request`); só o streaming de
  bytes (vídeo, imagem, legenda, torrent) usa o loopback interno. Detalhes em
  [ADR 0005](adr/0005-desktop-sidecar.md) e [ADR 0006](adr/0006-desktop-ipc-frontend-embutido.md).
- **Metadados da TMDB atualizados em background, não em tempo real.** Só entram no refresh automático os
  títulos em "Quero ver" ou "Assistindo": série em exibição a cada 24 h, série encerrada a cada 30 dias, filme só
  até lançar. Cada rodada (10 min) atualiza no máximo 5 títulos e para ao primeiro erro 429/5xx da TMDB. Sem
  `TMDB_API_KEY` o refresh não roda. O botão "Atualizar metadados" na página do título força uma atualização
  (uma a cada 60 s por título, mesmo se a tentativa falhar). A atualização busca direto na TMDB, mas a lista de
  temporadas que a página mostra ainda vem do cache em memória (até 60 min); a Agenda já usa o dado novo.
  Status, nota, anotações e progresso nunca são alterados pelo refresh.
- **Domínio público limitado a uma lista fechada de fontes** (coleções curadas e de licença marcada da Internet
  Archive, mais a Wikimedia Commons e a API da NASA) — cada uma publica a licença dos itens; ver
  [docs](providers/public-domain.md).
- **O torrent começa pelo derivado mais leve** (`_512kb`/`small`) para o vídeo abrir rápido, não pela
  melhor qualidade — o seletor na tela deixa você trocar para `large`/`1080p` a qualquer momento.
- **Só MP4/WebM tocam no navegador.** Itens da Archive que só têm `.ogv`/`.avi`/`.mkv` aparecem sem o
  player P2P (o download do torrent continua lá). Em **pasta local**, MKV/AVI/MOV/TS/WMV/FLV/MPEG são convertidos
  com ffmpeg, se ele estiver instalado ([docs/transcoding.md](transcoding.md)).
- **O torrent baixa adiantado enquanto está aberto.** É o comportamento do engine (medido: ~50 MB em
  20s mesmo sem nenhuma leitura), e é o mesmo de qualquer cliente P2P com buffer. O consumo é
  limitado por três coisas: fechar o painel, sair da tela, e o sweeper que derruba o torrent sem
  leitura por `TORRENT_IDLE_MINUTES` (padrão 10) — aí o disco é liberado.
