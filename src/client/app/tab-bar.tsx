import { Icon } from '../ui/icon.tsx';
import { isNavActive, PRIMARY_NAV } from './nav-model.ts';

/** Player e reprodução ocupam a tela inteira: a barra inferior sairia por cima dos controles. */
export const isImmersive = (path: string): boolean => path.startsWith('/watch/') || path.startsWith('/play/');

/** Barra inferior do celular: os mesmos destinos do topo, com nome. O CSS a esconde em telas largas. */
export function TabBar({ activePath }: { activePath: string }) {
  if (isImmersive(activePath)) return null;
  return (
    <nav className="tabbar" aria-label="Navegação rápida">
      <ul>
        {PRIMARY_NAV.map((it) => (
          <li key={it.path}>
            <a className="tabbar__link" href={`#${it.path}`} aria-current={isNavActive(it, activePath) ? 'page' : undefined}>
              <Icon name={it.icon} />
              {it.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
