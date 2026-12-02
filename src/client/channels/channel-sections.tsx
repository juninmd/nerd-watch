import { Artwork, Badge, Button, Card, EmptyState, Stack } from '@juninmd/sonido';
import type { TelegramItemDto } from '../api/index.ts';
import { resumePoint } from '../player/playback-store.ts';
import { savedPosition } from '../player/player-dock.ts';
import { Icon } from '../ui/icon.tsx';
import { VideoCard } from './channel-card.tsx';
import { pinnedPosts, type Playlist } from './channel-sections.ts';
import { messageLink, type PinInfo } from './channel-topics.ts';

const date = (iso: string | null): string => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '');

/** Tópicos do fórum como playlists: capa, contagem e data do último vídeo; abrir leva à grade do tópico. */
export function TopicsSection({ lists, onOpen }: { lists: readonly Playlist[]; onOpen: (id: string) => void }) {
  if (lists.length === 0) return <EmptyState icon={<Icon name="inbox" />} title="Este canal não tem tópicos" />;
  return (
    <ul className="tg-playlists">
      {lists.map(({ tab, cover, latestAt }) => (
        <li key={tab.id}>
          <Card className="tg-playlist" interactive padding="none" role="button" tabIndex={0} aria-label={`Abrir tópico ${tab.title}, ${tab.count} vídeos`} onClick={() => onOpen(tab.id)} onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              onOpen(tab.id);
            }}>
            <Artwork title={tab.title} src={cover ?? undefined} ratio="wide" />
            <Stack gap="sm" className="tg-card-meta">
              <div className="tg-card-title">{tab.pinned ? `Fixado · ${tab.title}` : tab.title}</div>
              <p className="inline-facts">
                <span>{tab.count} vídeo{tab.count === 1 ? '' : 's'}</span>
                {latestAt && <span>{date(latestAt)}</span>}
              </p>
            </Stack>
          </Card>
        </li>
      ))}
    </ul>
  );
}

interface PinnedProps {
  channelId: string;
  handle: string;
  items: readonly TelegramItemDto[];
  pins: readonly PinInfo[];
  onPlay: (item: TelegramItemDto) => void;
}

/** Posts fixos como cartões: texto do post e, quando há, o vídeo anexado com reprodução direta. */
export function PinnedSection({ channelId, handle, items, pins, onPlay }: PinnedProps) {
  const posts = pinnedPosts(items, pins);
  if (posts.length === 0) return <EmptyState icon={<Icon name="inbox" />} title="Nenhum post fixado neste canal" />;
  return (
    <Stack as="ul" gap="lg" className="tg-pinned">
      {posts.map(({ pin, item }) => {
        const saved = item ? savedPosition(`${channelId}:${item.messageId}`) : undefined;
        return (
          <li key={pin.messageId}>
            <Card padding="md">
              {pin.text && <p className="tg-pinned-text">{pin.text}</p>}
              {item && <VideoCard item={item} resumeAt={resumePoint(saved)} watched={saved?.done === true} row onPlay={() => onPlay(item)} />}
              <Stack direction="row" justify="between" align="center" gap="md" wrap={false} className="tg-pinned-foot">
                {pin.postedAt && <time dateTime={pin.postedAt}>{date(pin.postedAt)}</time>}
                <Button variant="ghost" size="sm" href={messageLink(handle, pin.messageId)} target="_blank" rel="noopener noreferrer">
                  Abrir no Telegram
                </Button>
              </Stack>
            </Card>
          </li>
        );
      })}
    </Stack>
  );
}

/** Prateleira horizontal de vídeos fixados no topo da aba Vídeos. */
export function PinnedShelf({ channelId, videos, onPlay, onAll }: { channelId: string; videos: readonly TelegramItemDto[]; onPlay: (item: TelegramItemDto) => void; onAll: () => void }) {
  if (videos.length === 0) return null;
  return (
    <section className="tg-shelf" aria-label="Vídeos fixados">
      <div className="section-head">
        <h3>
          Fixados <Badge>{videos.length}</Badge>
        </h3>
        <Button variant="ghost" size="sm" onClick={onAll}>
          Ver tudo
        </Button>
      </div>
      <ul className="tg-shelf-row">
        {videos.map((item) => {
          const saved = savedPosition(`${channelId}:${item.messageId}`);
          return (
            <li key={item.messageId}>
              <VideoCard item={item} resumeAt={resumePoint(saved)} watched={saved?.done === true} row={false} onPlay={() => onPlay(item)} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
