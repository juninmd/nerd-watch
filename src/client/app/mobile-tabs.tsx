import { Dock, type DockItem } from '@juninmd/sonido';
import { Icon } from '../ui/icon.tsx';
import { isNavActive, MOBILE_TABS } from './nav-model.ts';
import { DOCK_WRAP } from './shell-layout.ts';
import { navigate } from './router.ts';

const MORE = 'more';

/**
 * Barra de navegação do celular, sobre o Dock do Sonido. Quatro destinos frequentes e "Mais" abre a gaveta;
 * o destino fica marcado também nas telas filhas (ficha de título conta como Biblioteca, por exemplo).
 */
export function MobileTabs({ activePath, drawerOpen, onMore }: { activePath: string; drawerOpen: boolean; onMore: () => void }) {
  const active = MOBILE_TABS.find((tab) => isNavActive(tab, activePath));
  const items: DockItem<string>[] = [
    ...MOBILE_TABS.map((tab) => ({ key: tab.path, label: tab.shortLabel ?? tab.label, icon: <Icon name={tab.icon} /> })),
    { key: MORE, label: 'Mais', icon: <Icon name="menu" /> },
  ];
  return (
    <div className="shell-quick-nav" style={DOCK_WRAP}>
      <Dock
        position="inline"
        label="Navegação rápida"
        items={items}
        value={drawerOpen || !active ? MORE : active.path}
        onChange={(key) => (key === MORE ? onMore() : navigate(key))}
      />
    </div>
  );
}
