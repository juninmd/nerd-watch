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
});
