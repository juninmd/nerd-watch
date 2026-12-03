/** Cabeçalho comum dos cartões de Ajustes: ícone, título e a frase de estado; `badge` fica à direita. */
import { Stack, Surface, Text } from '@juninmd/sonido';
import type { ReactNode } from 'react';
import { Icon } from '../ui/icon.tsx';
import type { IconName } from '../ui/icons.ts';

export function SectionHead({ icon, title, text, badge }: { icon: IconName; title: string; text: ReactNode; badge?: ReactNode }) {
  return (
    <Stack direction="row" gap="sm" align="start" justify="between" wrap>
      <Stack direction="row" gap="sm" align="start" className="min-w-0 flex-1">
        <Surface padding="sm" radius="md" aria-hidden="true">
          <Icon name={icon} />
        </Surface>
        <Stack gap="xs">
          <Text as="h2" weight="strong">
            {title}
          </Text>
          <Text as="p" tone="dim">
            {text}
          </Text>
        </Stack>
      </Stack>
      {badge}
    </Stack>
  );
}
