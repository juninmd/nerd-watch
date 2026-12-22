/** Barra superior: marca, destinos em texto, busca e o menu da conta. No celular os destinos vão para a barra de baixo. */
import { Icon } from '../ui/icon.tsx';
import { AccountMenu, type AccountMenuProps } from './account-menu.tsx';
import { isNavActive, PRIMARY_NAV } from './nav-model.ts';
import { SeasonMark } from './season-fx.tsx';

export interface TopbarProps extends AccountMenuProps {
  activePath: string;
  paletteKey: string;
  onOpenPalette: () => void;
}

export function Topbar({ activePath, paletteKey, onOpenPalette, ...account }: TopbarProps) {
  return (
    <header className="topbar">
      <a className="topbar__brand" href="#/" aria-label="Nerd Watch, início">
        <Icon name="reel" />
        Nerd Watch
        <SeasonMark />
      </a>
      <nav className="topbar__nav" aria-label="Principal">
        <ul>
          {PRIMARY_NAV.map((it) => (
            <li key={it.path}>
              <a className="topbar__link" href={`#${it.path}`} aria-current={isNavActive(it, activePath) ? 'page' : undefined}>
                {it.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="topbar__tools">
        <button type="button" className="topbar__search" aria-haspopup="dialog" aria-label="Buscar" onClick={onOpenPalette}>
          <Icon name="search" />
          <span>Buscar</span>
          <kbd>{paletteKey}</kbd>
        </button>
        <AccountMenu {...account} />
      </div>
    </header>
  );
}
