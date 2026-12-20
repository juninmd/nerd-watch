import { Carousel } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { type ForYouDto, listForYou, listTaste, type TasteDto } from '../api/recommendations.ts';
import { navigate } from '../app/router.ts';
import { useAlive } from '../library/use-alive.ts';
import { Icon } from '../ui/icon.tsx';
import { PosterCard } from '../ui/poster-card.tsx';
import { libraryItemPath, titlePath } from '../ui/title-link.ts';

/** "Para você": a TMDB recomenda a partir do que você avaliou bem. Sem nota boa ou sem chave TMDB, a seção some. */
export function ForYouRail() {
  const [items, setItems] = useState<ForYouDto[]>([]);
  const [taste, setTaste] = useState<TasteDto[]>([]);
  const alive = useAlive();
  useEffect(() => {
    void listTaste()
      .then((r) => alive.current && setTaste(r.items))
      .catch(() => undefined);
    void listForYou()
      .then((r) => alive.current && setItems(r.items))
      .catch(() => undefined);
  }, [alive]);
  if (items.length === 0 && taste.length === 0) return null;
  return (
    <>
      {taste.length > 0 && (
        <Carousel title="Da sua fila, pra hoje" icon={<Icon name="star" size="sm" />} itemWidth={176} rail="auto">
          {taste.map((it) => (
            <PosterCard
              key={it.titleId}
              title={it.title.title}
              posterUrl={it.title.posterUrl}
              meta={`combina com ${it.because}`}
              score={it.title.voteAverage}
              onClick={() => navigate(libraryItemPath(it))}
            />
          ))}
        </Carousel>
      )}
      {items.length > 0 && (
        <Carousel title="Para você" icon={<Icon name="star" size="sm" />} itemWidth={176} rail="auto">
          {items.map((it) => (
            <PosterCard
              key={`${it.mediaType}:${it.tmdbId}`}
              title={it.title}
              posterUrl={it.posterUrl}
              meta={`porque você curtiu ${it.because}`}
              score={it.voteAverage}
              onClick={() => navigate(titlePath('tmdb', it.mediaType, String(it.tmdbId)))}
            />
          ))}
        </Carousel>
      )}
    </>
  );
}
