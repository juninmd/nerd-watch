# Revisão adversarial — PR #351 e PR #354 (nerd-watch)

Método: leitura do diff (merge 048eade = #351; commit edab58f = #354, PR aberta), leitura dos chamadores e do PosterCard do Sonido em node_modules.
`bun test tests/client` → 791 pass, 0 fail. `bunx biome check` nos arquivos tocados → 99 erros, quase todos de estilo de aspas
(config do ambiente × código). NÃO confirmei se o baseline já falha igual; tratar como não verificado.
Nada foi executado em navegador: tudo abaixo vem de leitura de código.

## Veredito
- PR #351 (pular abertura + contagem): APROVADO COM RESSALVAS. Lógica central correta e bem pensada; faltam 1 risco real (anúncio/undo), 1 de latência e testes de intenção.
- PR #354 (Assistir + setas): ALTERAÇÕES NECESSÁRIAS. O rótulo "Assistir" promete reprodução e entrega rolagem/ficha; a navegação tem um estado de foco preso e testes só cobrem a função pura idealizada.

---
## PR #351

### Média
1. skip-segments.ts:40 / episode-play-page.tsx:97-103 — salto silencioso, sem aviso nem desfazer.
   Cenário: leitor de tela ou pessoa com baixa visão sente o vídeo pular 90 s sem nenhum anúncio; quem queria ver a abertura não tem "Voltar" (só arrastar a barra, e aí `skipped` impede de pular de novo).
   Correção: ao pular, disparar aviso `role=status` ("Abertura pulada") e/ou toast com "Desfazer" (volta a `start`).
2. skip-segments.ts:42 (janela `t < start + 3`) + use-skip-times.ts:14-24 — segmentos chegam depois do vídeo.
   Cenário: IntroDB/AniSkip responde em >3 s (rede lenta, cache frio): o tempo já passou da janela e a abertura nunca é pulada, sem nenhum sinal. Também vale para quem retoma a 0:45 dentro de uma abertura 0:30-2:00 (esse caso é intencional; o da rede lenta não).
   Correção: reavaliar ao chegar a lista (`subscribeSkipSegments`) usando "t dentro do trecho e nunca pulado neste episódio", ou aceitar janela maior só quando a lista chegou depois do início.
3. episode-play-page.tsx:87 (`skipped`, `creditsFired`) — refs vivem enquanto `PlayView` viver.
   Cenário: `EpisodePlayPage` não volta a `loading` ao trocar de episódio (routes.tsx:164-175 só muda props; episode-play-page.tsx:293-317 faz `setLoad(ready)` direto). Se o router não remontar por rota, o Set de índices do episódio N bloqueia a abertura (índice 0) do N+1 — o caso de maratona. Não confirmei se main.ts remonta; `creditsFired` (já existente) teria o mesmo defeito, o que sugere que há remontagem, mas precisa de prova.
   Correção: zerar `skipped.current` (e `creditsFired`) no efeito de `ep`, ou usar `key={ep.season-ep.number}` no `PlayView`; adicionar teste.

### Baixa
4. skip-segments.ts:40-41 — `to: seg.end` sem validar. `end` NaN/Infinity ou > duração: `video.currentTime = NaN` lança TypeError dentro do `timeupdate`; end > duração termina o vídeo e dispara `finish` (conta regressiva) — comportamento defensável, mas não testado. Correção: `Number.isFinite(to)` e `Math.min(to, video.duration || to)`.
5. Índice como identidade (`done: Set<number>`): se a lista for substituída (ex.: segunda fonte do skip-times) os índices mudam e um trecho novo pode ser tratado como já pulado. Usar `${kind}:${start}`.
6. Segmentos sobrepostos/encadeados (abertura 30-120 + recap 120-150): funciona por acaso (cada salto espera o próximo `timeupdate`, ~250 ms). Se recap começa em 100, não pula porque `t=120 >= 103`. Sem teste de cadeia nem de sobreposição.
7. Pular manualmente pelo botão não entra em `skipped`; voltar a barra depois é arrastado uma vez. Inconsistente com o comentário "quem voltou de propósito".
8. episode-play-page.tsx — arquivo com 343 linhas (AGENTS.md:33 pede divisão acima de 300); o PR somou ~36. Extrair o bloco de preferências (Switch ×2 + Select) para `playback-prefs-panel.tsx`. Sobrou linha dupla em branco depois dos imports (formatador).
9. Contagem: opções 3/5/10/15 s, sem "desligada"; 3 s é curto para quem usa leitor de tela (WCAG 2.2.1 pede ajuste, que existe, mas o mínimo é agressivo). Desligar já existe via "Reprodução automática" — documentar na dica do Select.
10. UI só Sonido: ok (Switch, Select). Comentários em pt-BR com porquê: ok.

### Testes (tests/client/skip-segments.test.ts, player-prefs-countdown.test.ts)
- Provam a função pura e o `parseCountdown`; NÃO provam a intenção do usuário: nada exercita o `onTime` (o chamador é que grava em `skipped`, então o teste "não arrasta de novo" só passa porque o teste injeta o Set).
- Faltam: recap; limites (`start+3`, `end-1`); sobreposição/cadeia; `to` inválido; volta da barra via o efeito real; reset por episódio; persistência `setCountdownSeconds`/`getAutoSkip` (round-trip no storage).

---
## PR #354

### Alta
1. title-page-tmdb.tsx:108-110 e home-stage-model.ts:50 — "Assistir" não assiste.
   Cenário: filme → botão "Assistir" chama `jumpTo(where.current)` (só rola até "Onde assistir"); destaque não reproduzível → "Assistir" abre a ficha. Leitor de tela anuncia "Assistir" e a pessoa cai numa página sem reprodução; para o usuário simulado que "não achava como assistir" o problema muda de lugar, não some. Rótulo promete ação diferente da entregue (WCAG 2.5.3 / expectativa de nome).
   Correção: se há fonte/stream, o botão deve tocar (rota /play); se só há ficha, manter "Ver ficha"/"Onde assistir". Sem fonte: desabilitar com motivo, não relabel.
   Teste: nenhum cobre o novo rótulo (grep em tests/ só acha 'Assistir' em rota/outro modelo). Adicionar teste em home-stage-model e da ficha.

### Média
2. spatial-nav.ts:55-58 — foco preso/"tecla engolida".
   `e.preventDefault()` roda antes de confirmar que o foco mudou. PosterCard raiz é `<label>` (modo seleção), `<a>`, `<button>` ou `<div>` (PosterCard no Sonido, index.js ~14500). Em `<div>`/`<label>` `target.focus()` não faz nada: a seta é consumida e nada acontece. Em modo seleção o foco está no `<input>`, que cai em `TYPING` e a navegação nunca age (library-grid). Correção: focar o alvo focável (`target.matches(FOCUSABLE) ? target : target.querySelector('a,button,input')`), e só `preventDefault` se `document.activeElement` mudou; tratar checkbox de seleção.
3. spatial-nav.ts:14-33 — vertical por centro, não por borda.
   Fileira com razões mistas (poster 2:3 ao lado de banner 16:9, ou cartão com `hover scale`): o centro do vizinho da mesma fileira pode ficar abaixo do centro atual; ↓ escolhe vizinho lateral (`ahead` pequeno + `across*2`) em vez da fileira de baixo. O teste usa caixas todas iguais, então não vê. Correção: exigir `box.top >= origin.bottom - ε` para ↓ (e `bottom <= origin.top + ε` para ↑); `left/right` por bordas laterais; usar overlap no eixo transversal.
4. spatial-nav.ts:51 — "cartão visível" = `offsetParent !== null`. Não exclui `visibility:hidden`, `content-visibility:hidden`, `inert`, `aria-hidden`, ancestrais `[hidden]` com `display:contents`, nem `position:fixed` (offsetParent null, ficam de fora indevidamente). Cartões de uma prateleira recolhida podem receber foco. Correção: `c.checkVisibility({ visibilityProperty: true })` (suporte moderno; validar fallback) e `!c.closest('[inert],[aria-hidden="true"]')`.
5. spatial-nav.ts:49-52 — custo por tecla: `querySelectorAll` + `getBoundingClientRect` de TODOS os cartões a cada keydown (inclui `repeat` ao segurar a seta). Em Biblioteca/grade grande força layout síncrono repetido. Correção: ignorar `e.repeat` ou limitar a candidatos na direção/vizinhança da mesma seção; medir (orçamento ≤ 4 ms com 500 cartões).
6. spatial-nav.ts:46-48 — alcance parcial. Só age com foco já num cartão; a partir dos botões do destaque ou do cabeçalho, ↓ não entra nas prateleiras e o usuário de controle remoto/teclado cai no caso que o PR quer resolver. Sem Home/End. Aceitável como primeira etapa, mas o título do PR ("setas entre cartões") deve dizer isso; decidir se hero → primeira prateleira entra no escopo.
7. spatial-nav.ts:46 — listener global sem coordenação com player-keyboard.ts:81 (também em `document`, também em ←→↑↓) nem com episode-modal.tsx:85. Hoje não colide (dock/modal excluídos por `dialog[open]` e foco em cartão), mas depende da ordem de registro e de `defaultPrevented`; outro overlay que não seja `<dialog>` (paleta de comandos, popover) deixa as setas vazarem para os cartões atrás. Correção: checar `e.target.closest('[role=dialog],[popover]:popover-open,[aria-modal=true]')` além de `dialog[open]`; considerar `e.isComposing`.

### Baixa
8. spatial-nav.ts:57-58 — `scrollIntoView({block:'nearest'})` sem `scroll-margin-top`/`scroll-padding`: com cabeçalho fixo o cartão pode ficar sob ele (não verificado no CSS). `inline:'center'` rola também ancestrais horizontais da página. `matchMedia` consultado a cada tecla (barato, mas pode virar constante).
9. installSpatialNav não devolve função de remoção (HMR/testes registram em duplicata).
10. RTL: a lógica é puramente geométrica (left/right físicos), então funciona em RTL; sem teste, e `inline:'center'` ok. Ponto a favor.
11. Tab continua passando por todos os cartões (sem roving tabindex): sem regressão, mas as setas não reduzem paradas de Tab. Para leitor de tela em modo navegação as setas são interceptadas pelo SR: não entra em conflito, só não ajuda.

### Testes (tests/client/spatial-nav.test.ts)
- Só `pickNeighbor` em grade 3×2 uniforme. Não cobrem: fileira irregular/última fileira incompleta, razões mistas (item 3), RTL, caixas sobrepostas, tamanho zero, nem o handler (modal, campo de texto, modificadores, cartão oculto, foco que não se move — itens 2, 4, 7). O teste "→ não escapa para a fileira de baixo" é o único que prova intenção. Adicionar teste de handler com jsdom/happy-dom.

---
## Prioridade sugerida
1. #354 item 1 (rótulo × ação) e item 2 (foco preso) — bloqueiam merge.
2. #351 item 3 (reset por episódio, verificar) e item 1 (aviso/desfazer).
3. #354 itens 3-4 e testes de handler; #351 item 2 e testes de intenção.
