import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { SkipButton } from '../../src/client/player/skip-button.tsx';

const html = renderToStaticMarkup(<SkipButton segment={{ kind: 'intro', start: 2, end: 92 }} onSkip={() => undefined} />);
const sonidoCss = readFileSync(new URL('../../node_modules/@juninmd/sonido/dist/sonido.css', import.meta.url), 'utf8');

describe('botão "Pular abertura" sobre a barra do player', () => {
  test('fica uma camada acima da barra: por baixo dela o clique não chega', () => {
    // A barra do Sonido usa este mesmo token; se ele mudar lá, a camada do botão precisa acompanhar.
    expect(sonidoCss).toMatch(/\.sn-video\{[^}]*z-index:var\(--sn-z-raised\)/);
    expect(html).toContain('z-[calc(var(--sn-z-raised)+1)]');
    expect(html).toContain('pointer-events-auto');
  });

  test('não muda de lugar quando a barra some: o toque que acorda os controles perderia o botão', () => {
    expect(html).not.toContain('pc-idle');
  });

  test('clicar leva ao fim do trecho', () => {
    const seeks: number[] = [];
    const el = SkipButton({ segment: { kind: 'intro', start: 2, end: 92 }, onSkip: (to) => seeks.push(to) });
    (el.props as { onClick(): void }).onClick();
    expect(seeks).toEqual([92]);
  });
});
