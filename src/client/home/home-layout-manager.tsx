import { Button, Dialog, Stack, Switch, Text } from '@juninmd/sonido';
import { useState } from 'react';
import { arrangeBoards, moveBoard, type OrderPrefs, toggleHidden } from '../addons/catalog-prefs.ts';
import { openOverlay } from '../ui/overlay.tsx';
import { HOME_SECTIONS } from './home-layout.ts';

interface ManagerProps {
  prefs: OrderPrefs;
  onChange: (p: OrderPrefs) => void;
}

/** Mesmo gesto do gerenciador de catálogos: setas para ordenar (teclado e toque) e Switch para esconder. */
function HomeLayoutManager({ prefs: initial, onChange, onClose }: ManagerProps & { onClose: () => void }) {
  const [prefs, setPrefs] = useState(initial);
  const update = (p: OrderPrefs) => {
    setPrefs(p);
    onChange(p);
  };
  const list = arrangeBoards(HOME_SECTIONS, prefs);
  return (
    <Dialog
      open
      onClose={onClose}
      title="Organizar o início"
      description="A ordem e o que fica oculto valem só neste navegador."
      footer={
        <>
          <Button variant="ghost" onClick={() => update({ order: [], hidden: [] })}>
            Restaurar padrão
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Fechar
          </Button>
        </>
      }
    >
      <Stack as="ol" gap="sm">
        {list.map((s, i) => (
          <Stack as="li" key={s.key} direction="row" align="center" justify="between" gap="sm" wrap>
            <Text>{s.label}</Text>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Subir ${s.label}`}
              disabled={i === 0}
              onClick={() => update(moveBoard(HOME_SECTIONS, prefs, s.key, -1))}
            >
              ↑
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label={`Descer ${s.label}`}
              disabled={i === list.length - 1}
              onClick={() => update(moveBoard(HOME_SECTIONS, prefs, s.key, 1))}
            >
              ↓
            </Button>
            <Switch
              checked={!prefs.hidden.includes(s.key)}
              onChange={(on) => update(toggleHidden(prefs, s.key, !on))}
              label="Visível"
            />
          </Stack>
        ))}
      </Stack>
    </Dialog>
  );
}

export const openHomeLayoutManager = (props: ManagerProps): void => {
  openOverlay((close) => <HomeLayoutManager {...props} onClose={close} />);
};
