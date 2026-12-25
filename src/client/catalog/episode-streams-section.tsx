import { Button, Text } from '@juninmd/sonido';
import type { StreamsQueryResolver } from '../addons/episode-streams.ts';
import { StreamsBrowser } from '../addons/streams-browser.tsx';
import { useProgressiveStreams } from '../addons/use-progressive-streams.ts';
import { currentRoute, navigate } from '../app/router.ts';
import { isPlayable } from '../player/episode-play-model.ts';
import { episodeCode, type EpisodeView } from './episode-browser-model.ts';

export interface EpisodeStreamsProps {
  seriesTitle: string;
  ep: EpisodeView;
  streams: (ep: EpisodeView) => ReturnType<StreamsQueryResolver>;
  playPath?: (ep: EpisodeView) => string;
  /** Fecha o modal (antes de ir para o player dedicado ou para Addons). */
  onClose: () => void;
}

/** "Onde assistir" do episódio: links dos addons com filtro por tipo, qualidade mínima e ordem. */
export function EpisodeStreams({ seriesTitle, ep, streams, playPath, onClose }: EpisodeStreamsProps) {
  const q = streams(ep);
  const unavailable = 'unavailable' in q ? q.unavailable : null;
  const load = useProgressiveStreams('unavailable' in q ? null : q);

  if ('unavailable' in q)
    return (
      <Text as="p" tone="dim" size="sm">
        {unavailable}
      </Text>
    );
  return (
    <StreamsBrowser
      load={load}
      none={
        <Text as="p" tone="dim" size="sm">
          Instale um addon de streams em{' '}
          <Button
            variant="link"
            size="sm"
            onClick={() => {
              onClose();
              navigate('/addons');
            }}
          >
            Addons
          </Button>{' '}
          para ver links aqui.
        </Text>
      }
      title={`${seriesTitle} · ${episodeCode(ep)}`}
      posterUrl={null}
      route={currentRoute().path}
      onPick={(g, st) => {
        if (!playPath || !isPlayable(st)) return false;
        onClose();
        navigate(`${playPath(ep)}?addon=${encodeURIComponent(g.addonId)}&i=${st.index}`);
        return true;
      }}
      // Mesma busca de legendas que a linha de episódio antiga fazia.
      captions={{
        query: ep.name ?? seriesTitle,
        ...(q.tmdbId ? { tmdbId: q.tmdbId } : {}),
        ...(q.imdbId ? { imdbId: q.imdbId } : {}),
        mediaType: q.mediaType,
        season: q.season ?? null,
        episode: q.episode ?? null,
      }}
    />
  );
}
