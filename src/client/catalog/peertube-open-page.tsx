import { getOpenPeertube } from '../api/peertube-open.ts';
import { PublicMediaPage } from './public-media-page.tsx';

async function loadVideo(id: string, signal: AbortSignal) {
  const [host = '', uuid = ''] = id.split('/');
  const video = await getOpenPeertube(host, uuid, signal);
  return {
    item: {
      key: `peertube-open:${video.host}:${video.uuid}`,
      src: video.videoUrl ?? video.embedUrl,
      embedUrl: video.videoUrl ? null : video.embedUrl,
      title: video.name,
      subtitle: video.channel,
      poster: video.thumbnailUrl,
      channelId: 'peertube-open',
      messageId: video.uuid,
      durationSeconds: video.durationSeconds,
      route: `/peertube/${encodeURIComponent(video.host)}/${video.uuid}`,
      captions: { query: video.name },
    },
    metadata: [video.channel, video.host].filter(Boolean).join(' · '),
    description: video.description,
    license: video.license,
    licenseUrl: video.licenseUrl,
    credit: 'Vídeo hospedado na instância do autor; a licença é a declarada por ele.',
    pageUrl: video.pageUrl,
    // Sem arquivo direto não há o que baixar: o botão some.
    downloadLabel: video.videoUrl ? 'Baixar o vídeo' : '',
  };
}

/** Rota `/peertube/<host>/<uuid>`: o `id` chega como `host/uuid` para o loader genérico. */
export function PeertubeOpenPage({ host, uuid }: { host: string; uuid: string }) {
  return <PublicMediaPage key={`${host}/${uuid}`} id={`${host}/${uuid}`} provider="PeerTube" loadMedia={loadVideo} />;
}
