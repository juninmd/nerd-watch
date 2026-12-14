import { Badge, Button, Card, Stack, Text } from '@juninmd/sonido';
import type { AddonStreamDto } from '../api/stremio.ts';
import { Icon } from '../ui/icon.tsx';
import { parseStreamDetails } from './stream-details.ts';

export interface StreamCardProps {
  stream: AddonStreamDto;
  /** Clique em "Assistir"; o cartão não toca nada sozinho. */
  onPlay: () => void;
  /** Fonte tocando agora: destaca o cartão e marca o botão com `aria-current`. */
  playing?: boolean;
}

function StreamAction({ stream, onPlay, playing }: StreamCardProps) {
  // `error`: o addon devolveu um vídeo de aviso (token/cache). Não há o que tocar: mostra só o texto.
  if (stream.kind === 'error') {
    return (
      <Text as="span" tone="warning">
        <Icon name="alert" size="sm" /> Aviso do addon
      </Text>
    );
  }
  if (stream.kind === 'external') {
    if (!stream.url) {
      return <Text as="span" tone="warning">Link externo indisponível</Text>;
    }
    return (
      <Button
        variant="ghost"
        size="sm"
        href={stream.url ?? ''}
        target="_blank"
        rel="noopener noreferrer"
        iconStart={<Icon name="forward" size="sm" />}
      >
        Abrir fora
      </Button>
    );
  }
  const torrent = stream.kind === 'torrent';
  return (
    <Button
      size="sm"
      iconStart={<Icon name={torrent ? 'download' : 'play'} size="sm" />}
      aria-current={playing ? 'true' : undefined}
      onClick={onPlay}
    >
      {torrent ? 'Assistir P2P' : 'Assistir'}
    </Button>
  );
}

/**
 * Cartão detalhado de um stream do Stremio: cabeçalho, selos de resolução/codec/áudio/tamanho/seeds,
 * descrição completa preservando quebras de linha e metadados técnicos (arquivo, trackers, servidor).
 */
export function StreamCard(props: StreamCardProps) {
  const { stream } = props;
  const details = parseStreamDetails(stream);
  return (
    <Card as="li" padding="sm" surface="solid" className="min-w-0 [overflow-wrap:anywhere]">
      <Stack direction="row" justify="between" align="start" gap="sm" wrap>
        <Text as="strong" weight="strong">
          {details.heading}
        </Text>
        <StreamAction {...props} />
      </Stack>
      {details.badges.length > 0 && (
        <Stack direction="row" gap="xs" wrap>
          {details.badges.map((b) => (
            <Badge key={b.label} tone={b.tone === 'warn' ? 'warning' : b.tone}>
              {b.label}
            </Badge>
          ))}
        </Stack>
      )}
      {details.lines.length > 0 && (
        <Stack gap="xs">
          {details.lines.map((line) => (
            <Text key={line} as="div" tone="dim" size="sm">
              {line}
            </Text>
          ))}
        </Stack>
      )}
      {details.meta.length > 0 && (
        <Stack direction="row" gap="sm" wrap>
          {details.meta.map((m) => (
            <Text key={m} as="span" tone="faint" size="xs">
              {m}
            </Text>
          ))}
        </Stack>
      )}
    </Card>
  );
}
