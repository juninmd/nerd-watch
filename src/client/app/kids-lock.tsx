/**
 * Perfil infantil: as vitrines sem gênero confiável (catálogos de addons, domínio público, Commons, PeerTube) não
 * abrem. O servidor já responde vazio para elas; aqui a tela diz por quê em vez de parecer quebrada.
 */
import { EmptyState } from '@juninmd/sonido';
import { Icon } from '../ui/icon.tsx';

const LOCKED = ['/descobrir', '/public-domain', '/addons/', '/commons/', '/peertube/'] as const;

export const kidsLockedPath = (path: string): boolean =>
  LOCKED.some((p) => (p.endsWith('/') ? path.startsWith(p) : path === p));

export function KidsLocked() {
  return (
    <EmptyState
      icon={<Icon name="shield" />}
      title="Fora do perfil infantil"
      description="Esta vitrine não diz o gênero de cada título, então fica de fora no perfil infantil. Use Buscar para achar desenhos e filmes de família."
    />
  );
}
