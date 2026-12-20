import { Button } from '@juninmd/sonido';
import { sectionFor } from './nav-model.ts';

/** Links entre telas da mesma seção, preservando o menu de contexto e a abertura em outra aba. */
export function SectionTabs({ activePath }: { activePath: string }) {
  const section = sectionFor(activePath);
  if (!section) return null;
  return (
    <nav aria-label={`Seções de ${section.label}`} className="section-links max-w-full">
      <ul className="m-0 flex list-none flex-nowrap gap-1 overflow-x-auto p-0">
        {section.tabs.map((tab) => {
          const active = section.active === tab.path;
          return (
            <li key={tab.path}>
              <Button
                href={`#${tab.path}`}
                variant={active ? 'secondary' : 'ghost'}
                size="sm"
                aria-current={active ? 'page' : undefined}
              >
                {tab.label}
              </Button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
