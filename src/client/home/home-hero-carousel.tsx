import { Button, Hero, Stack, Text, useReducedMotion } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { navigate } from '../app/router.ts';
import { playPath } from '../player/episode-play-model.ts';
import { Icon } from '../ui/icon.tsx';
import { scoreLabel } from '../ui/poster-badges.ts';
import { libraryItemPath } from '../ui/title-link.ts';
import { HERO_INTERVAL_MS, type HeroSlide, nextSlide } from './home-hero.ts';

/**
 * Destaque do início que gira pelos títulos em andamento: a cada 9 s, com pontos para escolher. Para com o mouse
 * em cima, com foco dentro ou com "reduzir movimento"; o slide é anunciado quando parado ou trocado pela pessoa.
 *
 * A arte larga é a protagonista: sem pôster duplicando o título, o degradê escurece só a coluna do texto.
 */
export function HomeHeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const calm = useReducedMotion();
  const count = slides.length;

  useEffect(() => {
    if (paused || calm || count < 2) return;
    const timer = setTimeout(() => setIndex((i) => nextSlide(i, count)), HERO_INTERVAL_MS);
    return () => clearTimeout(timer);
  }, [index, paused, calm, count]);

  const slide = slides[Math.min(index, count - 1)];
  if (!slide) return null;
  const { item } = slide;
  const score = scoreLabel(item.title.voteAverage);
  // `libraryItemPath` já manda título do Telegram para a página do canal.
  const openDetails = () => navigate(libraryItemPath(item));
  const isTelegram = item.title.source === 'telegram';
  // Com o próximo episódio da fila, "Continuar" vai direto a ele; sem isso, abre a ficha.
  const playableId = /^[1-9]\d{0,9}$/.test(item.title.sourceId);
  const readyToPlay = slide.next !== undefined && playableId && (item.title.source === 'tmdb' || item.title.source === 'tvmaze');
  const continueTo = () => {
    if (readyToPlay && slide.next) {
      navigate(playPath(item.title.source as 'tmdb' | 'tvmaze', item.title.sourceId, slide.next.season, slide.next.episode));
      return;
    }
    navigate(libraryItemPath(item));
  };
  return (
    <section
      className="home-hero"
      aria-roledescription="carrossel"
      aria-label="Destaques em andamento"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        // Foco indo de um botão para outro dentro do carrossel não retoma a rotação.
        if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false);
      }}
      onKeyDown={(event) => {
        if (count < 2 || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
        event.preventDefault();
        setIndex((i) => nextSlide(i, count, event.key === 'ArrowLeft' ? -1 : 1));
      }}
    >
      {/* Girando sozinho, não anuncia (padrão WAI de carrossel); parado ou trocado pela pessoa, o leitor lê o novo slide. */}
      <div aria-live={paused || calm ? 'polite' : 'off'} aria-atomic="true">
        <Hero
          key={item.titleId}
          title={item.title.title}
          titleAs="h2"
          // Sem imagem larga, o pôster borrado dá a cor do título ao fundo (como na ficha) em vez de um card vazio.
          backdrop={item.title.backdropUrl ?? item.title.posterUrl ?? undefined}
          meta={
            <>
              {slide.highlight && (
                <Text as="span" tone="accent" weight="strong">
                  {slide.highlight}
                </Text>
              )}
              <span>{[slide.meta, item.title.releaseDate?.slice(0, 4), score ? `★ ${score}` : null].filter(Boolean).join(' · ')}</span>
            </>
          }
          actions={
            <>
              <Button variant="primary" onClick={continueTo}>
                {readyToPlay || item.title.mediaType === 'tv' ? 'Continuar' : 'Ver ficha'}
              </Button>
              {!isTelegram && readyToPlay && (
                <Button variant="secondary" onClick={openDetails}>
                  Ficha
                </Button>
              )}
            </>
          }
        />
      </div>
      {count > 1 && (
        <Stack direction="row" align="center" gap="xs" className="home-hero__nav">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Destaque anterior"
            onClick={() => setIndex((i) => nextSlide(i, count, -1))}
          >
            <Icon name="back" />
          </Button>
          <Stack as="nav" direction="row" align="center" gap="xs" aria-label="Escolher destaque">
            {slides.map((s, i) => (
              <Button
                key={s.item.titleId}
                variant={i === index ? 'primary' : 'ghost'}
                size="xs"
                aria-label={`Destaque ${i + 1} de ${count}: ${s.item.title.title}`}
                aria-current={i === index ? 'true' : undefined}
                onClick={() => setIndex(i)}
              />
            ))}
          </Stack>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Próximo destaque"
            onClick={() => setIndex((i) => nextSlide(i, count, 1))}
          >
            <Icon name="forward" />
          </Button>
        </Stack>
      )}
    </section>
  );
}
