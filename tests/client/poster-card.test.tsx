import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { PosterCard } from '../../src/client/ui/poster-card.tsx';

const card = (props: Partial<Parameters<typeof PosterCard>[0]> = {}) =>
  renderToStaticMarkup(<PosterCard title="Duas Luas" posterUrl="https://img.example/p.jpg" status="watched" onClick={() => undefined} {...props} />);

// Status, nota e novidade são texto lido junto do nome; a arte fica limpa, como no Sonido.
describe('pôster sem selos sobre a imagem', () => {
  test('status e nota viram a linha de fatos', () => {
    const html = card({ meta: '2011', score: 8.94 });
    expect(html).toContain('2011 · Assistido · ★ 8.9');
    expect(html).not.toContain('sn-poster-card__score');
  });

  test('assistido esmaece o pôster pelo Sonido, sem depender da imagem', () => {
    expect(card()).toContain('sn-poster-card--watched');
    expect(card({ status: 'want' })).not.toContain('sn-poster-card--watched');
  });

  test('episódio novo aparece antes dos fatos', () => {
    const html = card({ status: 'watching', flag: { kind: 'new', label: '2 ep. novos' } });
    expect(html.indexOf('2 ep. novos')).toBeGreaterThan(-1);
    expect(html.indexOf('2 ep. novos')).toBeLessThan(html.indexOf('Assistindo'));
  });

  test('nome e fatos são texto visível do cartão, lido pelo leitor de tela sem prévia escondida', () => {
    const html = card({ meta: '2011' });
    expect(html).toContain('sn-poster-card__title');
    expect(html).toContain('2011');
  });

  test('posição no Top 10 é um selo com o número sobre a arte', () => {
    const html = card({ rank: 3 });
    expect(html).toContain('sn-poster-card__badge');
    expect(html).toContain('#3');
  });
});

describe('semântica do cartão', () => {
  test('fora do modo seleção é um botão nomeado pelo texto visível', () => {
    const html = card({ meta: '2011', score: 8.9 });
    expect(html).toMatch(/^<button [^>]*type="button"/);
    // Sem aria-label: o nome vem do texto visível (WCAG 2.5.3, axe label-content-name-mismatch).
    expect(html).not.toContain('aria-label');
    expect(html).toContain('Duas Luas');
    expect(html).toContain('2011 · Assistido');
    expect(html).not.toContain('role="checkbox"');
  });

  test('no modo seleção é uma caixa de marcação de verdade', () => {
    const html = card({ selection: { selected: true, onToggle: () => undefined } });
    // A marca fica no canto da arte: o rótulo é o ancestral posicionado e a caixa tem alvo de 24 px.
    expect(html).toMatch(/<label class="relative">/);
    expect(html).toMatch(/<input type="checkbox" class="[^"]*absolute[^"]*--sn-hit-min[^"]*"/);
    expect(html).toContain('checked=""');
  });
});
