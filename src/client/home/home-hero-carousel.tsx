import { Button, Hero, useReducedMotion } from '@juninmd/sonido';
import { type CSSProperties, useEffect, useState } from 'react';
import { setAmbient } from '../app/ambient.ts';
import { navigate } from '../app/router.ts';
import { playPath } from '../player/episode-play-model.ts';
import { Icon } from '../ui/icon.tsx';
import { posterCssUrl } from '../ui/poster-css.ts';
import { scoreLabel } from '../ui/poster-badges.ts';
import { libraryItemPath } from '../ui/title-link.ts';
import { HERO_INTERVAL_MS, type HeroSlide, heroHue, heroInitials, nextSlide } from './home-hero.ts';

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
  const ambientArt = slide?.item.title.backdropUrl ?? slide?.item.title.posterUrl ?? null;
  useEffect(() => {
    setAmbient(ambientArt);
    return () => setAmbient(null);
  }, [ambientArt]);
  if (!slide) return null;
  const { item } = slide;
  const score = scoreLabel(item.title.voteAverage);
  // `libraryItemPath` já manda título do Telegram para a página do canal.
  const openDetails = () => navigate(libraryItemPath(item));
  const isTelegram = item.title.source === 'telegram';
  // Sem arte larga nem pôster, o destaque ganha um fundo próprio (matiz do título + grão) em vez de um bloco vazio.
  const hasArt = Boolean(item.title.backdropUrl || item.title.posterUrl);
  const art = item.title.backdropUrl ?? item.title.posterUrl ?? undefined;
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
      style={{ '--home-hero-hue': heroHue(item.title.title) } as CSSProperties}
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
      {art && (
        <span
          className="home-hero__glow"
          key={item.titleId}
          style={{ backgroundImage: posterCssUrl(art) }}
          aria-hidden="true"
        />
      )}
      <div aria-live={paused || calm ? 'polite' : 'off'} aria-atomic="true">
        <Hero
          key={item.titleId}
          className={`home-hero__slide${item.title.backdropUrl ? '' : ' is-poster-bg'}${hasArt ? '' : ' is-fallback'}`}
          title={item.title.title}
          titleAs="h2"
          // Sem arte nenhuma, o brasão das iniciais ocupa a direita em marca d'água; some no celular.
          aside={!hasArt ? <span className="home-hero__monogram" aria-hidden data-initials={heroInitials(item.title.title)} /> : undefined}
          // Sem imagem larga, o pôster borrado dá a cor do título ao fundo (como na ficha) em vez de um card vazio.
          backdrop={item.title.backdropUrl ?? item.title.posterUrl ?? undefined}
          meta={
            <>
              {slide.highlight && <span className="home-hero__new">{slide.highlight}</span>}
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
        <nav className="home-hero__dots" aria-label="Escolher destaque">
          {slides.map((s, i) => (
            <button
              type="button"
              key={s.item.titleId}
              className={i === index ? 'is-on' : undefined}
              aria-label={`Destaque ${i + 1} de ${count}: ${s.item.title.title}`}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => setIndex(i)}
            />
          ))}
        </nav>
      )}
      {count > 1 && (
        <>
          <button
            type="button"
            className="home-hero__arrow is-prev"
            aria-label="Destaque anterior"
            onClick={() => setIndex((i) => nextSlide(i, count, -1))}
          >
            <Icon name="back" />
          </button>
          <button
            type="button"
            className="home-hero__arrow is-next"
            aria-label="Próximo destaque"
            onClick={() => setIndex((i) => nextSlide(i, count, 1))}
          >
            <Icon name="forward" />
          </button>
        </>
      )}
      {count > 1 && !paused && !calm && (
        <span
          className="home-hero__timer"
          key={index}
          style={{ animationDuration: `${HERO_INTERVAL_MS}ms` }}
          aria-hidden="true"
        />
      )}
    </section>
  );
}
