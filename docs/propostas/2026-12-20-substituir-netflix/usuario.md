# Revisão como usuário real — nerd-watch (Netflix/HBO Max como régua)

Ambiente: build local, `bun run seed` (26 títulos fictícios, sem capas), DB temporário, TMDB sem chave, rede aberta para TVmaze/Archive.org. Chromium 1280px e 390px, deviceScaleFactor 1. Prints em `prints/` (amostra de 4 de 33 telas; as demais ficaram fora do repo pelo peso).
Fluxos feitos: home → busca → ficha (série e domínio público) → fonte → play → legenda → home ("continuar assistindo") → teclado → celular.
Limite: sem addon Stremio, sem torrent real e sem bot do Telegram nesta sessão. Esses três caminhos de fonte **não foram exercitados**. Só o play direto do Archive.org foi testado.

## O que funcionou
- Busca (Enter) devolve 27 resultados com pôsteres, abas Tudo/Séries/Anime/Domínio público e contadores (`06-busca-enter-desk.png`).
- Play inline do Archive.org toca (readyState 4); o ponto de parada é salvo e a home mostra "Continuar de onde parou · 2%" e a fileira "Continuar assistindo" (`16-home-apos-play-desk.png`).
- Foco visível em todos os 22 primeiros Tab (outline 2–3px). Sem erro de JS. Navegação entre rotas em menos de 15 ms (chunks em cache). Alvos de toque no celular todos ≥44px.

## Atritos priorizados

| # | Sev. | Atrito | Como reproduzir | Print |
|---|------|--------|-----------------|-------|
| 1 | Alta | **Não existe botão "Assistir/Play" na ficha nem no hero.** O CTA principal da home é "Ver ficha"; na ficha de série o CTA é "Onde assistir", que só rola a página até um painel. Netflix e HBO têm ▶ Assistir em 1 clique. | Home → "Ver ficha" → "Onde assistir" | 01-home-desk, 05-ficha-desk, 08-onde-assistir-desk |
| 2 | Alta | **Fonte escondida e sem explicação.** O painel "Onde assistir" diz "Nenhum streaming listado para sua região"; o modal do episódio diz "Instale um addon em Addons". Não há seletor de fonte (torrent/Telegram/addon) com chips ou qualidade, nem um "melhor fonte automática". Para um usuário novo, o app termina num beco sem saída. | Ficha Maré Alta → clicar em T1·E09 | 09-episodio-desk |
| 3 | Alta | **Hero sem imagem.** Sem capa/backdrop, o hero é título gigante sobre fundo preto, cercado de vazio (≈170px em branco abaixo da saudação). Os cards "Em cartaz" e "Em andamento" viram gradiente com iniciais. Parece protótipo, não Netflix. Falta fallback com identidade (paleta, textura) e backdrop 16:9. | Abrir home | 01-home-desk, 01-home-mob |
| 4 | Alta | **Setas do teclado/controle remoto não fazem nada nos carrosséis.** Só Tab anda: são 22 Tab até chegar ao 2º carrossel, e cada cartão tem 2 paradas (DIV + BUTTON). Não há navegação espacial (←→↑↓) nem Enter que abra. No hero, Enter nas miniaturas não abre nada. | Tab 8x na home, ArrowRight/Down/Enter | 17-teclado-tab-desk |
| 5 | Média | **Ficha sem abas, sem trailer, sem "ao focar".** Ficha é página única longa (hero → episódios → coluna "Sua lista"). Não há abas (Episódios / Elenco / Semelhantes / Trailer), nem prévia em vídeo ao focar/hover. O painel "Sua lista" (status, tags, "Vínculo errado?") disputa espaço com o conteúdo. | Abrir qualquer ficha | 05-ficha-desk-full, 08-onde-assistir-desk |
| 6 | Média | **Play do Archive.org fica abaixo da dobra** (≈560px de rolagem no desktop; no celular o player só aparece depois do hero). Título "ABOUT BANANAS" é cortado em "ABOUT …" ao rolar (header colante) no celular. | Domínio público → About Bananas | 11-ficha-dp-desk, 20-player-mobile |
| 7 | Média | **Modal de legendas confuso.** "Buscar legendas" para título sem IMDb mostra apenas "Não achamos o IMDb… fontes pedem esse id", sem caminho útil além do upload. O modal tem botões de sincronia empilhados e centralizados, rolagem interna, e o preview ocupa a metade da tela. O CC do player não abre menu rápido (Desligada/Idioma), abre o modal inteiro. Netflix: menu de áudio e legendas em 1 toque. | Player → CC → Buscar legendas | 14, 15-legendas-*-desk |
| 8 | Média | **Busca só responde em Enter.** Digitar mostra chips de sugestão e um estado "Digite o nome de um título acima" mesmo com texto digitado (impressão de que nada aconteceu). Faltam resultados ao vivo e histórico. | /search, digitar "mare" sem Enter | 03-busca-mare-desk, 04-busca-vazio-resultado-mob |
| 9 | Média | **Estado "sem resultado" é seco**: só "Nada enc…" sem sugestão (verificar ortografia, buscar em Domínio público, adicionar link de addon). | Buscar "xyzqwk" + Enter | 07-busca-sem-resultado-desk |
| 10 | Baixa | **Ficha em modo offline** exibe dois parágrafos técnicos ("TMDB_API_KEY", variável de ambiente) para o usuário comum; mensagem é para quem instala, não para quem assiste. | Ficha Maré Alta | 05-ficha-desk, 21-ficha-serie-mobile |
| 11 | Baixa | **Dock inferior do celular sobrepõe** conteúdo (barra de busca de episódios, status da lista) sem reservar respiro no final da rolagem; sobrepõe a barra de progresso do player em certos pontos. | Celular → ficha → rolar | 20-player-mobile, 21-ficha-serie-mobile |
| 12 | Baixa | Carrossel "Em andamento" não fica na 1ª tela (hero + "Em cartaz" ocupam 800px) e "Continuar" aparece como cartão flutuante à direita só no desktop. Em andamento só tem 3 cartões e deixa 60% da linha vazia. | Home 1280px | 01-home-desk-full |
| 13 | Baixa | Cabeçalho de seção usa 2 títulos duplicados ("EM CARTAZ 01/03" e "01 EM ANDAMENTO"), numeração decorativa sem função; "Ver biblioteca" em fonte de ~11px. | Home | 01-home-desk-full |

Cliques para assistir (cenário feliz, Archive.org): home → busca → Enter → card → rolar → "Toque para reproduzir" = 4 cliques + rolagem. Netflix: 2 (card → ▶).

## 5 mudanças de front-end de maior impacto
1. **CTA "▶ Assistir" / "Continuar T1·E9" no hero e na ficha**, que abre o player direto na melhor fonte; o painel de fontes vira um seletor secundário ("Trocar fonte"), com chips Torrent / Telegram / Addon, qualidade e estado de cada um. Resolve #1, #2 e #6.
2. **Hero cinematográfico com fallback**: backdrop 16:9, gradiente de marca quando não houver imagem, trailer mudo ao focar por ~1,5 s e bloco "Continuar" dentro do hero em vez de cartão avulso. Resolve #3 e #12.
3. **Navegação espacial por teclado/controle** (roving tabindex em carrosséis, ←→ dentro da fileira, ↑↓ entre fileiras, Enter abre, Esc volta, memória do último foco ao retornar) e um card = uma parada de Tab. Resolve #4.
4. **Ficha em abas** (Episódios · Detalhes · Semelhantes · Trailer), "Sua lista" reduzida a botões (＋ Minha lista, ✓ Visto, ★ nota) e episódios com thumbnail, barra de progresso e ▶ por linha. Resolve #5 e #10.
5. **Player e legendas no estilo Netflix**: menu rápido de CC/áudio/velocidade dentro do player, busca de legenda com resultado ao vivo e fallback claro (sem IMDb → campo de busca por nome/ano), controles da dock do celular sem sobrepor o player. Complementa com busca ao vivo (#8) e estados vazios acionáveis (#9). Resolve #7, #8, #9 e #11.
