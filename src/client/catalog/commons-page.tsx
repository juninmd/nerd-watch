import { getCommonsVideo } from '../api/commons.ts';
import { PublicMediaPage } from './public-media-page.tsx';

async function loadCommons(title: string, signal: AbortSignal) {
  const video = await getCommonsVideo(title, signal);
  return {
    item: {
      key: `commons:${video.title}`,
      src: video.videoUrl,
      title: video.name,
      subtitle: 'Wikimedia Commons',
      poster: video.thumbnailUrl,
      channelId: 'commons',
      messageId: video.title,
      durationSeconds: null,
      route: `/commons/${encodeURIComponent(video.title)}`,
      captions: { query: video.name },
    },
    metadata: ['Wikimedia Commons', video.author].filter(Boolean).join(' · '),
    description: video.description,
    license: video.license,
    licenseUrl: video.licenseUrl,
    pageUrl: video.pageUrl,
    downloadLabel: 'Baixar o arquivo',
  };
}

export function CommonsPage({ title }: { title: string }) {
  return <PublicMediaPage key={title} id={title} provider="Wikimedia Commons" loadMedia={loadCommons} />;
}
