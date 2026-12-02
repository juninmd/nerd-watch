import { Artwork, Button, Card, ConfirmButton, ProgressBar, Stack, Text } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { navigate } from '../app/router.ts';
import { canShareAppLink, copyAppLink } from '../app/share-link.ts';
import { watchPath } from '../channels/telegram-items.ts';
import { mediaUrl } from '../platform/tauri.ts';
import { Icon } from '../ui/icon.tsx';
import { formatDuration } from '../ui/time-format.ts';
import {
  clearContinueWatching,
  continueWatching,
  markContinueWatchingDone,
  removeFromContinueWatching,
} from './playback-positions.ts';
import { PLAYBACK_CHANGED_EVENT } from './playback-sync.ts';

const MAX_CARDS = 12;

type Entry = ReturnType<typeof continueWatching>[number];

function ResumeCard({ entry, onRemove }: { entry: Entry; onRemove(): void }) {
  const { meta, position, resumeAt } = entry;
  const total = position.duration && position.duration > 0 ? position.duration : null;
  const percent = total ? Math.min(100, Math.round((resumeAt / total) * 100)) : 0;
  const left = total ? formatDuration(Math.max(0, Math.round(total - resumeAt))) : null;
  const route = meta.route ?? watchPath(meta.channelId, meta.messageId);
  const go = () => navigate(route);
  return (
    <Card
      className="cursor-pointer self-start"
      interactive
      padding="sm"
      role="link"
      tabIndex={0}
      aria-label={`Continuar ${meta.title} de ${formatDuration(resumeAt)}`}
      onClick={go}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && e.key === 'Enter') go();
      }}
    >
      <Artwork ratio="wide" src={meta.poster ? mediaUrl(meta.poster) : undefined} title={meta.title} decorative />
      <Stack gap="xs">
        <Text weight="strong" size="sm">
          {meta.title}
        </Text>
        <Text size="sm" tone="faint">
          {meta.subtitle} · {left ? `faltam ${left}` : `parou em ${formatDuration(resumeAt)}`}
        </Text>
      </Stack>
      <ProgressBar size="sm" value={percent} label={`${percent}% assistido`} />
      <Stack
        direction="row"
        gap="xs"
        justify="end"
        wrap
        className="pointer-coarse:[&_.sn-button]:min-h-[var(--sn-hit)] pointer-coarse:[&_.sn-button]:min-w-[var(--sn-hit)]"
      >
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Marcar ${meta.title} como visto`}
          title="Marcar como visto"
          onClick={(e) => {
            e.stopPropagation();
            markContinueWatchingDone(entry.key);
            onRemove();
          }}
        >
          <Icon name="check" size="sm" />
        </Button>
        {canShareAppLink() && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Copiar link para continuar ${meta.title}`}
            title="Copiar link para continuar"
            onClick={(e) => {
              e.stopPropagation();
              copyAppLink(route, { at: resumeAt, label: 'Link para continuar' });
            }}
          >
            <Icon name="link" size="sm" />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Remover ${meta.title} de continuar assistindo`}
          title="Remover de continuar assistindo"
          onClick={(e) => {
            e.stopPropagation();
            removeFromContinueWatching(entry.key);
            onRemove();
          }}
        >
          <Icon name="x" size="sm" />
        </Button>
      </Stack>
    </Card>
  );
}

/**
 * Cards dos vídeos que o usuário começou e não terminou (posição salva neste navegador), sem contêiner: quem chama
 * os põe no trilho. Relê ao sincronizar (`PLAYBACK_CHANGED_EVENT`) e conta quantos há via `onCountChange`.
 */
export function ContinueWatchingCards({ onCountChange }: { onCountChange?: (n: number) => void }) {
  const [entries, setEntries] = useState(() => continueWatching(MAX_CARDS));
  useEffect(() => {
    const reload = () => setEntries(continueWatching(MAX_CARDS));
    window.addEventListener(PLAYBACK_CHANGED_EVENT, reload);
    return () => window.removeEventListener(PLAYBACK_CHANGED_EVENT, reload);
  }, []);
  useEffect(() => onCountChange?.(entries.length), [entries.length, onCountChange]);
  return entries.map((entry) => (
    <ResumeCard
      key={entry.key}
      entry={entry}
      onRemove={() => setEntries((list) => list.filter((e) => e.key !== entry.key))}
    />
  ));
}

/** Botão "Limpar tudo": confirma em dois passos e apaga todas as posições em andamento (os cards se redesenham). */
export function ClearContinueWatchingButton() {
  return (
    <ConfirmButton
      variant="ghost"
      size="sm"
      ask='Limpar tudo de "Continuar assistindo"? Só o progresso some; os vídeos continuam nos canais e na biblioteca.'
      confirmLabel="Limpar"
      onConfirm={clearContinueWatching}
    >
      Limpar tudo
    </ConfirmButton>
  );
}
