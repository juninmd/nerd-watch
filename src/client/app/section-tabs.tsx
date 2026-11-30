import { SubTabs } from '@juninmd/sonido';
import { sectionFor } from './nav-model.ts';
import { navigate } from './router.ts';

/** Abas do destino atual (Biblioteca: Títulos, Listas, Diário, Estatísticas). Somem em telas sem irmãs. */
export function SectionTabs({ activePath }: { activePath: string }) {
  const section = sectionFor(activePath);
  if (!section) return null;
  return (
    <nav className="section-tabs" aria-label={`Seções de ${section.label}`}>
      <SubTabs
        label={section.label}
        items={section.tabs.map((t) => ({ key: t.path, label: t.label }))}
        value={section.active}
        onChange={navigate}
      />
    </nav>
  );
}
