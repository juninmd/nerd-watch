import { useEffect, useState } from 'react';
import { getTitleLogo, type LogoSource } from '../api/title-logo.ts';
import { readLogo, type TitleLogoImage } from '../ui/title-logo.tsx';

export interface LogoRef {
  source: LogoSource;
  id: string;
  mediaType: 'movie' | 'tv';
}

/** Quem tem logo é título com id do IMDb: TMDB e TVmaze chegam nela; anime, manual e domínio público ficam só com o nome. */
export const logoRef = (source: string, id: string, mediaType: 'movie' | 'tv'): LogoRef | null =>
  (source === 'tmdb' || source === 'tvmaze') && /^[1-9]\d{0,9}$/.test(id) ? { source, id, mediaType } : null;

/** Já medidos nesta visita: voltar ao Início ou trocar de miniatura mostra o logo sem piscar o nome antes. */
const known = new Map<string, TitleLogoImage | null>();
const keyOf = (ref: LogoRef): string => `${ref.source}/${ref.mediaType}/${ref.id}`;

/** Logo do título, ou `null` enquanto não chega e quando não existe. */
export const useTitleLogo = (ref: LogoRef | null): TitleLogoImage | null => {
  const key = ref && keyOf(ref);
  const [, setLoaded] = useState<string | null>(null);
  useEffect(() => {
    if (!key || !ref || known.has(key)) return;
    let live = true;
    getTitleLogo(ref.source, ref.id, ref.mediaType)
      .then((url) => (url ? readLogo(url) : null))
      .then((logo) => {
        known.set(key, logo);
        if (live) setLoaded(key);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
    // `ref` é remontado a cada render; a chave é o que o identifica.
  }, [key]);
  return (key && known.get(key)) || null;
};
