import { Button, Stack } from '@juninmd/sonido';
import type { TelegramItemDto } from '../api/index.ts';
import { canShareAppLink, copyAppLink } from '../app/share-link.ts';
import { resumePoint } from '../player/playback-store.ts';
import { savedPosition } from '../player/player-dock.ts';
import { Icon } from '../ui/icon.tsx';
import { VideoCard } from './channel-card.tsx';
import { LinkBadge, openLinkDialog } from './telegram-link.tsx';
import { linkHintOf } from './link-hint.ts';
import { itemTitle, needsTitleLink, watchPath } from './telegram-items.ts';

interface VideoItemProps {
  channelId: string;
  item: TelegramItemDto;
  row: boolean;
  onPlay: () => void;
  onLinked: () => void;
}

/** Vídeo da lista com os controles fora do card (que já é um botão de reprodução): nada de controle dentro de controle. */
export function VideoItem({ channelId, item, row, onPlay, onLinked }: VideoItemProps) {
  const saved = savedPosition(`${channelId}:${item.messageId}`);
  const resumeAt = resumePoint(saved);
  const title = itemTitle(item);
  const share = canShareAppLink();
  // Vídeo que já se identifica pelo nome mas não casou com a biblioteca: oferece achar a série no catálogo.
  const hint = item.link ? null : linkHintOf(item);
  const bind = needsTitleLink(item) || hint !== null;
  return (
    <Stack gap="sm">
      <VideoCard item={item} resumeAt={resumeAt} watched={saved?.done === true} row={row} onPlay={onPlay} />
      {(item.link || share || bind) && (
        <Stack direction="row" align="center" gap="sm" wrap>
          <LinkBadge link={item.link ?? null} />
          {share && (
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Copiar link de “${title}”`}
              iconStart={<Icon name="link" size="sm" />}
              onClick={() => copyAppLink(watchPath(channelId, item.messageId), { at: resumeAt, label: 'Link do vídeo' })}
            >
              Link
            </Button>
          )}
          {bind && (
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Vincular “${title}” a um título`}
              onClick={() => openLinkDialog({ channelId, messageId: item.messageId, current: item.link ?? null, hint, onDone: onLinked })}
            >
              {item.link ? 'alterar vínculo' : hint ? 'Achar a série' : 'Vincular a um título'}
            </Button>
          )}
        </Stack>
      )}
    </Stack>
  );
}
