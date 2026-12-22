import { Button, Popover } from '@juninmd/sonido';
import type { ReactNode } from 'react';
import { Icon } from './icon.tsx';

/** Filtros secundários atrás de um botão só; `active` conta os que estão valendo, para nada filtrar escondido. */
export function FilterPopover({ active, label = 'Filtros', children }: { active: number; label?: string; children: ReactNode }) {
  return (
    <Popover
      label={label}
      trigger={(props) => (
        <Button variant="secondary" iconStart={<Icon name="sliders" size="sm" />} {...props}>
          {active > 0 ? `${label} (${active})` : label}
        </Button>
      )}
    >
      <div className="filter-panel">{children}</div>
    </Popover>
  );
}
