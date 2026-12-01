import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { PosterCard } from '../../src/client/ui/poster-card.tsx';

const card = (props: Partial<Parameters<typeof PosterCard>[0]> = {}) =>
  renderToStaticMarkup(<PosterCard title="Duas Luas" posterUrl="https://img.example/p.jpg" status="watched" onClick={() => undefined} {...props} />);

// Selos em cima do pôster competiam com a arte; status, nota e novidade agora são texto lido junto do nome.
describe('pôster sem selos sobre a imagem', () => {
  test('status e nota viram a linha de fatos', () => {
    const html = card({ meta: '2011', score: 8.94 });
    expect(html).toContain('2011 · Assistido · ★\u00a08.9');
    expect(html).not.toContain('sn-badge');
  });

  test('assistido com imagem só esmaece o pôster', () => {
    expect(card()).toContain('is-watched');
    expect(card({ posterUrl: null })).not.toContain('is-watched');
  });

  test('episódio novo aparece antes dos fatos', () => {
    const html = card({ status: 'watching', flag: { kind: 'new', label: '2 ep. novos' } });
    expect(html).toContain('poster-card__flag');
    expect(html.indexOf('2 ep. novos')).toBeLessThan(html.indexOf('Assistindo'));
  });

  test('a prévia do hover é decorativa: o leitor de tela já lê nome e fatos embaixo', () => {
    const html = card({ meta: '2011' });
    expect(html).toMatch(/class="poster-card__hover" aria-hidden="true"/);
  });

  test('posição no Top 10 é um numeral decorativo sobre a arte', () => {
    const html = card({ rank: 3 });
    expect(html).toContain('poster-card__rank');
    expect(html).toContain('>3</span>');
  });
});

describe('semântica do cartão', () => {
  test('fora do modo seleção é um botão nomeado pelo texto visível', () => {
    const html = card({ meta: '2011', score: 8.9 });
    expect(html).toContain('<button type="button"');
    // Sem aria-label: o nome vem do texto visível (WCAG 2.5.3, axe label-content-name-mismatch).
    expect(html).not.toContain('aria-label');
    expect(html).toContain('Duas Luas');
    expect(html).toContain('2011 · Assistido');
    expect(html).not.toContain('role="checkbox"');
  });

  test('no modo seleção é uma caixa de marcação de verdade', () => {
    const html = card({ selection: { selected: true, onToggle: () => undefined } });
    expect(html).toContain('<label class="poster-card">');
    expect(html).toContain('<input type="checkbox"');
    expect(html).toContain('checked=""');
  });
});
