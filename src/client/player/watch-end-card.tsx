import { Button, Stack, Text } from '@juninmd/sonido';
import { useCallback, useEffect, useRef, useState } from 'react';
import { OVERLAY_CLASS } from './player-overlays.tsx';

/** Cartão de fim por cima do vídeo (fim do canal ou do episódio), com contagem opcional até seguir sozinho. */

interface EndCountdown {
  /** Segundos restantes; null quando não há contagem (reprodução automática desligada). */
  left: number | null;
}

/** Estado do cartão de fim: `start` mostra (com contagem se `auto`), `stop` some. Ao zerar chama `onDone`. */
export const useEndCountdown = (onDone: () => void) => {
  const [end, setEnd] = useState<EndCountdown | null>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const counting = end !== null && end.left !== null;

  useEffect(() => {
    if (!counting) return;
    const timer = setInterval(() => {
      setEnd((cur) => (cur && cur.left !== null ? { left: cur.left - 1 } : cur));
    }, 1000);
    return () => clearInterval(timer);
  }, [counting]);

  useEffect(() => {
    if (end?.left !== null && end?.left !== undefined && end.left <= 0) {
      setEnd(null);
      done.current();
    }
  }, [end]);

  const start = useCallback((seconds: number, auto: boolean) => setEnd({ left: auto ? seconds : null }), []);
  const stop = useCallback(() => setEnd(null), []);
  return { end, start, stop };
};

export interface WatchEndCardProps {
  caption: string;
  title: string;
  /** Texto da contagem já com o número (ex.: "começa em 5s"); vazio sem contagem. */
  countText: string;
  onGo(): void;
  onStay(): void;
}

export function WatchEndCard({ caption, title, countText, onGo, onStay }: WatchEndCardProps) {
  const go = useRef<HTMLButtonElement>(null);
  useEffect(() => go.current?.focus(), []);
  return (
    <div className={OVERLAY_CLASS}>
      <Stack direction="column" align="center" gap="sm">
        {/* O alerta anuncia só o título, uma vez; a contagem muda a cada segundo e não pode falar a cada tique. */}
        <Stack direction="column" align="center" gap="sm" role="alert">
          <Text as="small" size="sm" tone="faint">
            {caption}
          </Text>
          <Text as="b" size="lg" weight="strong">
            {title}
          </Text>
        </Stack>
        <Text size="sm" tone="faint">
          {countText}
        </Text>
        <Stack direction="row" justify="center" gap="sm" wrap>
          <Button ref={go} variant="primary" size="sm" onClick={onGo}>
            Assistir agora
          </Button>
          <Button variant="ghost" size="sm" onClick={onStay}>
            Ficar aqui
          </Button>
        </Stack>
      </Stack>
    </div>
  );
}
