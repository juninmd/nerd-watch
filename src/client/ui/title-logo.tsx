import type { CSSProperties } from 'react';
import { type LogoShape, logoShape } from './logo-pixels.ts';

export interface TitleLogoImage extends LogoShape {
  url: string;
  /** Largura dividida pela altura do desenho, já sem a sobra transparente. */
  ratio: number;
}

/** Basta uma amostra pequena para saber a cor e a caixa. */
const SAMPLE = 200;

/** Baixa e mede o logo antes de ele aparecer: imagem quebrada, vazia ou sem permissão de leitura vira `null`. */
export const readLogo = async (url: string): Promise<TitleLogoImage | null> => {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  try {
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = SAMPLE;
    canvas.height = Math.max(1, Math.round((SAMPLE * img.naturalHeight) / img.naturalWidth));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const shape = logoShape(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
    if (!shape) return null;
    const { left, right, top, bottom } = shape.box;
    return { url, ...shape, ratio: ((right - left) * img.naturalWidth) / ((bottom - top) * img.naturalHeight) };
  } catch {
    return null;
  }
};

/** Logo recortado na sobra. Preto em tema escuro (ou branco em tema claro) é pintado com a cor do texto. */
export function TitleLogo({ logo }: { logo: TitleLogoImage }) {
  const { left, right, top, bottom } = logo.box;
  const scheme = getComputedStyle(document.documentElement).colorScheme.includes('light') ? 'light' : 'dark';
  const tint = logo.tone === scheme;
  const style: CSSProperties & Record<`--${string}`, string | number> = {
    '--logo-ratio': logo.ratio,
    '--logo-w': `${100 / (right - left)}%`,
    '--logo-h': `${100 / (bottom - top)}%`,
    '--logo-x': `${(-100 * left) / (right - left)}%`,
    '--logo-y': `${(-100 * top) / (bottom - top)}%`,
    ...(tint && { '--logo-url': `url("${logo.url}")` }),
  };
  return (
    <span className="title-logo" style={style} data-tint={tint || undefined} aria-hidden="true">
      {!tint && <img src={logo.url} alt="" crossOrigin="anonymous" />}
    </span>
  );
}
