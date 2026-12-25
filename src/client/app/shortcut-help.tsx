import { Dialog, KeyValueList, Kbd } from '@juninmd/sonido';
import { shortcutHelpRows } from './shortcut-keys.ts';

/** Ajuda de atalhos (`?`): a lista vem de `shortcutHelpRows`, a mesma fonte da navegação "g + letra". */
export function ShortcutHelp({ onClose }: { onClose: () => void }) {
  const rows = shortcutHelpRows(navigator.platform);
  return (
    <Dialog open onClose={onClose} title="Atalhos de teclado">
      <KeyValueList items={rows.map(([keys, label]) => ({ label, value: <Kbd>{keys}</Kbd> }))} />
    </Dialog>
  );
}
