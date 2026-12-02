import { Button, Card, Spinner, Stack, Text } from '@juninmd/sonido';
import { Icon } from '../ui/icon.tsx';
import { allAnswered, type Collected, hasPlayable } from './source-collector.ts';

/** Tela de carregamento do episódio: cada addon com o que já mandou e "Tocar agora" para não esperar o resto. */
export function SourceCollectorCard({ collected, onPlayNow }: { collected: Collected; onPlayNow: () => void }) {
  const done = collected.addons.filter((a) => a.status !== 'pending').length;
  return (
    <Card
      className="source-collector absolute top-1/2 left-1/2 w-[min(26rem,calc(100%_-_2rem))] -translate-x-1/2 -translate-y-1/2"
      padding="md"
      surface="solid"
      role="status"
      aria-live="polite"
    >
      <Stack gap="sm">
        <Stack direction="row" align="center" gap="sm">
          {!allAnswered(collected) && <Spinner size={14} />}
          <Text weight="strong">
            Procurando fontes… {done} de {collected.addons.length} addons
          </Text>
        </Stack>
        <Stack as="ul" gap="xs">
          {collected.addons.map((a) => (
            <Stack as="li" key={a.addonId} direction="row" justify="between" align="center" gap="sm" className={`is-${a.status}`}>
              <Text>{a.name}</Text>
              {a.status === 'pending' && <Text tone="faint">Aguardando</Text>}
              {a.status === 'error' && <Text tone="danger" className="collector-err">Sem resposta</Text>}
              {a.status === 'done' && (
                <Text tone={a.count ? 'default' : 'faint'}>
                  {a.count ? `${a.count} fonte${a.count === 1 ? '' : 's'}${a.bestHeight ? ` · até ${a.bestHeight}p` : ''}` : 'Nada'}
                </Text>
              )}
            </Stack>
          ))}
        </Stack>
        <Button variant="primary" size="sm" iconStart={<Icon name="play" size="sm" />} disabled={!hasPlayable(collected)} onClick={onPlayNow}>
          Tocar agora
        </Button>
      </Stack>
    </Card>
  );
}
