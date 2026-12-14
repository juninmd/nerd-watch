import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { StreamGroup, StreamGroupSkeleton } from '../../src/client/addons/stream-group.tsx';
import type { AddonStreamGroup } from '../../src/client/addons/stream-lookup.ts';
import { STREAM_PREVIEW } from '../../src/client/addons/stream-preview.ts';

const group = (count: number, error: string | null = null): AddonStreamGroup => ({
  addonId: 'a',
  name: 'Addon',
  host: 'addon.example',
  type: 'movie',
  contentId: 'tt1',
  error,
  streams: Array.from({ length: count }, (_, index) => ({
    index,
    kind: 'url' as const,
    title: `Fonte ${index}`,
    url: `https://cdn.example/${index}.mp4`,
    infoHash: null,
    fileIdx: null,
    filename: null,
  })),
});

const render = (g: AddonStreamGroup, expanded: boolean, playingIndex: number | null = null) =>
  renderToStaticMarkup(<StreamGroup group={g} expanded={expanded} onToggle={() => undefined} onPlay={() => undefined} playingIndex={playingIndex} />);

// Cada cartão é um <li> (Card as="li"): o marcador é a própria lista, sem classe de CSS.
const cards = (html: string) => html.match(/<li\b/g)?.length ?? 0;

describe('StreamGroup', () => {
  test('lista longa mostra só a prévia e oferece abrir o resto, para 500 cartões não travarem a tela', () => {
    const html = render(group(20), false);
    expect(cards(html)).toBe(STREAM_PREVIEW);
    expect(html).toContain('mostrar todos (20)');
  });

  test('lista aberta mostra tudo e oferece fechar', () => {
    const html = render(group(20), true);
    expect(cards(html)).toBe(20);
    expect(html).toContain('mostrar menos');
  });

  test('erro do addon aparece no lugar da lista', () => {
    const html = render(group(0, 'timeout'), false);
    expect(html).toContain('erro: timeout');
    expect(cards(html)).toBe(0);
  });

  test('marca só o cartão que está tocando', () => {
    const html = render(group(3), false, 1);
    // O estado "tocando" vai no botão do stream (aria-current), não numa classe de CSS.
    expect(html.match(/aria-current="true"/g)?.length).toBe(1);
  });
});

describe('StreamGroupSkeleton', () => {
  test('addon que ainda não respondeu mostra o nome e um aviso de carga, sem cartões', () => {
    const html = renderToStaticMarkup(<StreamGroupSkeleton name="Torrentio" />);
    expect(html).toContain('Torrentio');
    expect(html).toContain('Consultando Torrentio');
    expect(cards(html)).toBe(0);
  });
});

describe('StreamGroup grade', () => {
  test('cartões ficam numa grade responsiva e o cabeçalho conta quantos links o addon trouxe', () => {
    const html = render(group(3), false);
    expect(html).toContain('auto-fill');
    expect(html).toContain('>3<');
  });
});
