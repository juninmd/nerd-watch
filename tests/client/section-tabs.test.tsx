import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { SectionTabs } from '../../src/client/app/section-tabs.tsx';

describe('navegação entre telas da mesma seção', () => {
  test('usa links de rota com a página atual indicada', () => {
    const html = renderToStaticMarkup(<SectionTabs activePath="/lists" />);
    expect(html).toContain('aria-label="Seções de Biblioteca"');
    expect(html).toMatch(/<a (?=[^>]*href="#\/lists")(?=[^>]*aria-current="page")[^>]*>/);
    expect(html).toMatch(/<a [^>]*href="#\/stats"/);
    expect(html).not.toContain('role="tab"');
  });

  test('não inventa seção para telas sem rotas irmãs', () => {
    expect(renderToStaticMarkup(<SectionTabs activePath="/" />)).toBe('');
  });
});
