import { Artwork, Stack, Text } from '@juninmd/sonido';
import type { TelegramChannelDto } from '../api/index.ts';
import { mediaUrl } from '../platform/tauri.ts';
import { formatDuration } from '../ui/time-format.ts';
import type { DockItem } from './dock-item.ts';
import { resumePoint } from './playback-store.ts';
import { savedPosition } from './playback-positions.ts';
import type { QueueOrder } from './player-prefs.ts';

/* Cada vídeo é um botão com miniatura à esquerda; a coluna do texto cede em vez de estourar. */
export const NEXT_ITEM =
  'flex w-full items-center gap-[var(--sn-space-3)] border-0 bg-transparent p-[var(--sn-space-1-5)] text-left text-[color:inherit] hover:bg-[var(--sn-color-surface-hover)] focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-[color:var(--sn-color-accent-2)] [&>:last-child]:min-w-0';
/* Miniatura de vídeo: largura fixa de até 10.5rem, cedendo a 42% do item. */
export const ARTWORK_WIDE = '[&_.sn-artwork]:flex-[0_0_min(10.5rem,42%)]';
/* Canal: miniatura redonda e pequena, no lugar da capa de vídeo. */
const ARTWORK_ROUND = '[&_.sn-artwork]:flex-[0_0_4.5rem] [&_.sn-artwork]:rounded-full';

/** Lista lateral da tela de reprodução: próximos vídeos, os anteriores na ordem escolhida e o próximo canal. */

function NextRow({ item, onPlay }: { item: DockItem; onPlay(): void }) {
  const length = formatDuration(item.durationSeconds);
  const saved = savedPosition(item.key);
  const resumeAt = resumePoint(saved);
  const status = saved?.done ? ' · assistido' : resumeAt !== null ? ` · parou em ${formatDuration(resumeAt)}` : '';
  return (
    <button type="button" className={`${NEXT_ITEM} ${ARTWORK_WIDE}`} onClick={onPlay}>
      <Artwork
        ratio="wide"
        src={item.poster ? mediaUrl(item.poster) : undefined}
        title={item.title}
        badge={length || undefined}
        decorative
      />
      <Stack as="span" gap="xs">
        <Text as="span" weight="strong" size="sm">
          {item.title}
        </Text>
        <Text as="span" size="sm" tone="faint">
          {item.subtitle}
          {status}
        </Text>
      </Stack>
    </button>
  );
}

const earlierHeading = (order: QueueOrder): string =>
  order === 'newest' ? 'Mais recentes' : order === 'oldest' ? 'Mais antigos' : order === 'episodes' ? 'Episódios anteriores' : 'Anteriores na lista';

export interface WatchQueueProps {
  queue: DockItem[];
  index: number;
  order: QueueOrder;
  nextChannel: TelegramChannelDto | null;
  onPlay(index: number): void;
  onNextChannel(): void;
}

export function WatchQueue({ queue, index, order, nextChannel, onPlay, onNextChannel }: WatchQueueProps) {
  // Antes do atual na fila = já passou na ordem escolhida; entram depois dos próximos para a lista nunca ficar vazia.
  const upcoming = queue.slice(index + 1);
  const earlier = queue.slice(0, index);
  return (
    <Stack gap="xs">
      {upcoming.map((it, k) => (
        <NextRow key={it.key} item={it} onPlay={() => onPlay(index + 1 + k)} />
      ))}
      {earlier.length > 0 && (
        <>
          <Text as="h3" size="sm" weight="strong" tone="faint">
            {earlierHeading(order)}
          </Text>
          {earlier.map((it, k) => (
            <NextRow key={it.key} item={it} onPlay={() => onPlay(k)} />
          ))}
        </>
      )}
      {upcoming.length + earlier.length === 0 && <Text as="p" tone="dim">Este canal só tem este vídeo por enquanto.</Text>}
      {nextChannel && (
        <>
          <Text as="h3" size="sm" weight="strong" tone="faint">
            Próximo canal
          </Text>
          <button type="button" className={`${NEXT_ITEM} ${ARTWORK_ROUND}`} onClick={onNextChannel}>
            <Artwork
              ratio="square"
              src={nextChannel.posterUrl ? mediaUrl(nextChannel.posterUrl) : undefined}
              title={nextChannel.title}
              decorative
            />
            <Stack as="span" gap="xs">
              <Text as="span" weight="strong" size="sm">
                {nextChannel.title}
              </Text>
              <Text as="span" size="sm" tone="faint">
                {nextChannel.itemCount} vídeo{nextChannel.itemCount === 1 ? '' : 's'}
              </Text>
            </Stack>
          </button>
        </>
      )}
    </Stack>
  );
}
