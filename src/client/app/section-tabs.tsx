import { sectionFor } from './nav-model.ts';

/** Links entre telas da mesma seção, preservando o menu de contexto e a abertura em outra aba. */
export function SectionTabs({ activePath }: { activePath: string }) {
  const section = sectionFor(activePath);
  if (!section) return null;
  return (
    <nav aria-label={`Seções de ${section.label}`} className="section-links">
      <ul>
        {section.tabs.map((tab) => (
          <li key={tab.path}>
            <a className="section-links__link" href={`#${tab.path}`} aria-current={section.active === tab.path ? 'page' : undefined}>
              {tab.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
