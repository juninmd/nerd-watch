# Paridade visual com o Nuvio: o que mudou e por quê

Auditoria do [NuvioCodeineXO](https://github.com/codeineXO/NuvioCodeineXO) (fork Compose Multiplatform do
Nuvio) comparada com a tela do nerd-watch, e o que foi trazido para cá. As capturas usam o mesmo banco de
demonstração nos dois lados (`bun run seed` + arte de exemplo), então a comparação é do desenho, não do conteúdo.

| Antes | Depois |
|---|---|
| ![Início antes](./antes-inicio.jpg) | ![Início depois](./depois-inicio.jpg) |
| ![Biblioteca antes](./antes-biblioteca.jpg) | ![Biblioteca depois](./depois-biblioteca.jpg) |
| ![Ficha antes](./antes-ficha.jpg) | ![Ficha depois](./depois-ficha.jpg) |

Biblioteca no modo lista (a coluna única estava inerte por um comentário CSS sem fechamento, corrigido aqui):

![Biblioteca em lista](./depois-biblioteca-lista.jpg)

Celular:

| Antes | Depois |
|---|---|
| ![Início no celular, antes](./antes-inicio-mobile.jpg) | ![Início no celular, depois](./depois-inicio-mobile.jpg) |

## O que o Nuvio faz melhor

1. **Destaque com a arte larga como protagonista.** O herói tem altura `clamp(0.56·W, 460, 640)`, degradê
   horizontal que escurece só a coluna do texto e uma base que derrete na cor da página. O poster não se repete
   ao lado do título; a arte cobre o painel inteiro.
2. **Prateleira sem caixa.** O cartão é a arte com raio de 12 px, texto solto embaixo, `hover` em escala 1.045
   com brilho extraído da própria capa. Não existe superfície de card em volta do pôster.
3. **Ritmo entre seções.** Título da faixa em 18/24, setas circulares de vidro à direita, "ver tudo" em pílula,
   respiro constante de 24–32 px. Aqui havia três tamanhos de cabeçalho e um link de texto solto.
4. **Tipografia de display maior** (`38/42` para título de página, `48/52` no herói) e `tabular-nums` em números.

## O que foi aplicado neste PR

- **`ui/poster-card.tsx`**: o cartão deixou de ser um `Card` do Sonido com superfície e virou arte colada +
  texto embaixo (nome em duas linhas, fatos em duas linhas). Ganhou `hover` com elevação, anel de foco visível
  no teclado e, no modo seleção, uma caixa de marcação real (`<input type=checkbox>` escondido + `:has()`),
  com o mesmo desenho de antes.
- **`home/home-hero-carousel.tsx`**: saiu o pôster duplicado, entrou a arte larga nítida com degradê em duas
  direções, altura `clamp(340px, 38vw, 460px)`, CTA primária em pílula de 44 px e uma ação secundária
  ("Ver ficha"). O título ganhou escala `clamp(2.35rem, 4.6vw, 4rem)` sem brigar com o texto.
- **`styles/components.css`**: herói e cartão reescritos com os tokens existentes; nada de hex novo.
- **`styles/layout.css`**: "ver tudo"/"ver biblioteca" virou pílula com borda e fundo de superfície.
- **Ficha**: as regras de arte nítida da ficha (`.title-hero:not(.is-poster-bg)`) foram preservadas — o patch do
  destaque mexe só em `.home-hero`.
- **Modo lista da biblioteca**: a coluna única nunca era aplicada porque um comentário CSS sem fechamento
  (`library.css`) engolia as regras; o comentário foi removido e a linha ganhou superfície própria, já que o
  cartão deixou de ter a caixa do `Card`.


## Deliberadamente deixado de fora

- Extração de cor dominante da capa (aura/glow colorido do Nuvio): exige `canvas` sobre imagem de CDN de
  terceiros (CORS) e um cache de cores; fica para um PR próprio, com orçamento de memória definido.
- Parallax do herói e abertura pôster→ficha em 550 ms: dependem de `View Transitions` por item, hoje só usadas
  na troca de rota (`ui/effects.ts`). Também é PR próprio, porque mexe no roteador.
- Tema claro continua com os mesmos tokens; as regras novas usam `var(--bg)`/`var(--surface)` e acompanham o
  tema automaticamente.

## Altura do destaque

O card do destaque é mais baixo de propósito (`clamp(340px, 38vw, 460px)` e não 640 px como no Nuvio): esta é uma
tela de uso diário, e a fila precisa aparecer na primeira dobra. Não "corrija" isso para 640 px sem medir de novo
o quanto da fila sai da tela.
