import { Avatar, Button, Stack, Surface, Text } from '@juninmd/sonido';
import type { TelegramChannelDetailDto } from '../api/index.ts';
import { canShareAppLink } from '../app/share-link.ts';
import { itemDescription, itemFileName } from '../channels/telegram-items.ts';
import { MODE_INFO } from '../connections/source-modes.ts';
import { mediaUrl } from '../platform/tauri.ts';
import { Icon } from '../ui/icon.tsx';
import { formatDuration } from '../ui/time-format.ts';

type ChannelItem = TelegramChannelDetailDto['items'][number];

export interface WatchInfoProps {
  channel: TelegramChannelDetailDto;
  detail: ChannelItem;
  title: string;
  embed: boolean;
  onCopyLink(): void;
  onMinimize(): void;
}

/** Cabeçalho abaixo do vídeo: título, arquivo, canal, ações (link, minimizar, abrir na origem) e descrição. */
export function WatchInfo({ channel: d, detail, title, embed, onCopyLink, onMinimize }: WatchInfoProps) {
  const description = itemDescription(detail);
  const fileName = itemFileName(detail);
  const meta = [
    detail.postedAt ? new Date(detail.postedAt).toLocaleDateString('pt-BR') : null,
    formatDuration(detail.durationSeconds),
  ]
    .filter(Boolean)
    .join(' · ');
  const channelHref = `#/telegram/${d.titleId}`;
  return (
    <Stack gap="md">
      <Button variant="ghost" size="sm" href={channelHref} iconStart={<Icon name="back" size="sm" />}>
        Voltar ao canal
      </Button>
      <Text as="h1" size="lg" weight="strong">
        {title}
      </Text>
      {fileName && (
        <Text as="p" size="sm" tone="faint" className="wrap-anywhere">
          arquivo: {fileName}
        </Text>
      )}
      <Stack direction="row" align="center" gap="md">
        {/* biome-ignore lint/a11y/useAnchorContent: avatar decorativo; o mesmo destino é o link do nome ao lado, então fica fora do teclado e do leitor */}
        <a href={channelHref} aria-hidden="true" tabIndex={-1}>
          <Avatar name={d.title} src={d.posterUrl ? mediaUrl(d.posterUrl) : undefined} size={44} />
        </a>
        <Stack gap="xs">
          <a href={channelHref}>
            <b>{d.title}</b>
          </a>
          <Text as="small" size="sm" tone="faint">
            {meta}
          </Text>
        </Stack>
        <Stack direction="row" gap="sm" align="stretch" wrap>
          {canShareAppLink() && (
            <Button
              variant="ghost"
              size="sm"
              title="Copiar link deste vídeo"
              iconStart={<Icon name="link" size="sm" />}
              onClick={onCopyLink}
            >
              Link
            </Button>
          )}
          {!embed && (
            <Button variant="ghost" size="sm" iconStart={<Icon name="minimize" size="sm" />} onClick={onMinimize}>
              Minimizar
            </Button>
          )}
          {d.link && (
            <Button variant="ghost" size="sm" href={d.link} target="_blank" rel="noopener noreferrer">
              {MODE_INFO[d.mode].open}
            </Button>
          )}
        </Stack>
      </Stack>
      {description && (
        <Surface padding="md" className="wrap-anywhere whitespace-pre-line">
          <Text as="p" tone="dim">
            {description}
          </Text>
        </Surface>
      )}
    </Stack>
  );
}
