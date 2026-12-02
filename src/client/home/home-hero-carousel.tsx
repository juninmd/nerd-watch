import { Button, Hero, Text } from '@juninmd/sonido';
import { useState } from 'react';
import { navigate } from '../app/router.ts';
import { playPath } from '../player/episode-play-model.ts';
import { Icon } from '../ui/icon.tsx';
import { scoreLabel } from '../ui/poster-badges.ts';
import { libraryItemPath } from '../ui/title-link.ts';
import type { HeroSlide } from './home-hero.ts';

/**
 * Destaque do início para os títulos em andamento. A troca é sempre manual: os controles do Sonido
 * funcionam com mouse, teclado e leitor de tela, evitando que a arte e a ação mudem sob a pessoa.
 *
 * A arte larga é a protagonista: sem pôster duplicando o título, o degradê escurece só a coluna do texto.
 */
export function HomeHeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0);
  const count = slides.length;

  const activeIndex = Math.min(index, count - 1);
  const slide = slides[activeIndex];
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
      aria-roledescription="carrossel"
      aria-label="Destaques em andamento"
      onKeyDown={(event) => {
        if (count < 2 || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
        event.preventDefault();
        const target = activeIndex + (event.key === 'ArrowLeft' ? -1 : 1);
        setIndex(Math.max(0, Math.min(target, count - 1)));
      }}
    >
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {activeIndex + 1} de {count}: {item.title.title}
      </span>
      <Hero
        title={item.title.title}
        titleAs="h2"
        className="nw-feature-hero min-h-[21rem] gap-5 rounded-2xl px-5 py-6 sm:px-8 md:min-h-[29rem] lg:px-12 lg:py-9"
        slides={count}
        slideIndex={activeIndex}
        onSlideChange={setIndex}
        dots
        arrows
        data-art={item.title.backdropUrl ? 'wide' : item.title.posterUrl ? 'poster' : 'none'}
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
            <Button variant="primary" iconStart={<Icon name={readyToPlay ? 'play' : 'film'} size="sm" />} onClick={continueTo}>
              {readyToPlay ? 'Continuar' : 'Ver ficha'}
            </Button>
            {!isTelegram && readyToPlay && (
              <Button variant="secondary" onClick={openDetails}>
                Ficha
              </Button>
            )}
          </>
        }
      />
    </section>
  );
}
