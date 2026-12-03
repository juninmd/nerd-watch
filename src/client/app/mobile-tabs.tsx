import { Icon } from '../ui/icon.tsx';
import { isNavActive, MOBILE_TABS } from './nav-model.ts';
import { TAB_ITEM, TABBAR } from './shell-layout.ts';

/**
 * Barra de abas do celular. Quatro destinos frequentes e "Mais" abre a gaveta; a aba fica marcada
 * também nas telas filhas (ficha de título conta como Biblioteca, por exemplo).
 */
export function MobileTabs({ activePath, drawerOpen, onMore }: { activePath: string; drawerOpen: boolean; onMore: () => void }) {
  const hasActiveTab = MOBILE_TABS.some((tab) => isNavActive(tab, activePath));
  return (
    <nav className="shell-quick-nav" aria-label="Navegação rápida" style={TABBAR}>
      {MOBILE_TABS.map((tab) => {
        const active = isNavActive(tab, activePath);
        return (
          <a
            key={tab.path}
            href={`#${tab.path}`}
            style={{ ...TAB_ITEM, color: active ? 'var(--sn-color-accent)' : TAB_ITEM.color }}
            aria-current={active ? 'page' : undefined}
          >
            <Icon name={tab.icon} />
            <span>{tab.shortLabel ?? tab.label}</span>
          </a>
        );
      })}
      <button
        type="button"
        style={{ ...TAB_ITEM, background: 'none', border: 0, font: 'inherit', color: !hasActiveTab ? 'var(--sn-color-accent)' : TAB_ITEM.color }}
        aria-controls="sidebar"
        aria-expanded={drawerOpen}
        aria-label="Mais telas"
        onClick={onMore}
      >
        <Icon name="menu" />
        <span>Mais</span>
      </button>
    </nav>
  );
}
