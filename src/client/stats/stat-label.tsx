import { Text } from '@juninmd/sonido';
import type { ReactNode } from 'react';
import { Icon } from '../ui/icon.tsx';
import type { IconName } from '../ui/icons.ts';

/** Título de cartão de estatística: ícone decorativo ao lado do nome, sempre como h2. */
export function StatLabel({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <Text as="h2" size="sm" tone="dim" weight="medium" className="inline-flex items-center gap-2">
      <span aria-hidden="true">
        <Icon name={icon} size="sm" />
      </span>
      {children}
    </Text>
  );
}
