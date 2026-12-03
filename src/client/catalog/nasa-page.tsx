import { getNasaVideo } from '../api/nasa.ts';
import { PublicMediaPage } from './public-media-page.tsx';

async function loadNasa(nasaId: string, signal: AbortSignal) {
  const video = await getNasaVideo(nasaId, signal);
  return {
    item: {
      key: `nasa:${video.nasaId}`,
      src: video.videoUrl,
      title: video.title,
      subtitle: 'NASA',
      poster: video.thumbnailUrl,
      channelId: 'nasa',
      messageId: video.nasaId,
      durationSeconds: null,
      route: `/nasa/${encodeURIComponent(video.nasaId)}`,
      captions: { query: video.title },
    },
    metadata: ['NASA', video.center, video.year].filter(Boolean).join(' · '),
    description: video.description,
    license: video.license,
    credit: 'O uso da mídia não implica endosso da NASA.',
    pageUrl: video.pageUrl,
    subtitleUrl: video.subtitleUrl,
    downloadLabel: 'Baixar o vídeo',
  };
}

export function NasaPage({ nasaId }: { nasaId: string }) {
  return <PublicMediaPage key={nasaId} id={nasaId} provider="NASA" loadMedia={loadNasa} />;
}
