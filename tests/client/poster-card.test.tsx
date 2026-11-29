import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { PosterCard } from '../../src/client/ui/poster-card.tsx';

const card = (posterUrl: string | null) =>
  renderToStaticMarkup(<PosterCard title="Duas Luas" posterUrl={posterUrl} status="watched" onClick={() => undefined} />);

describe('pôster assistido', () => {
  test('com imagem, o carimbo marca o assistido', () => {
    const html = card('https://img.example/p.jpg');
    expect(html).toContain('poster-card__stamp');
  });

  // Sem imagem o Artwork mostra as iniciais; o carimbo por cima deixava os dois ilegíveis.
  test('sem imagem, vira selo de status e não cobre as iniciais', () => {
    const html = card(null);
    expect(html).not.toContain('poster-card__stamp');
    expect(html).toContain('sn-badge');
    expect(html).toContain('assistido');
  });
});
