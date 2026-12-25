import { Surface } from '@juninmd/sonido';
import { EMBED_ALLOW, EMBED_SANDBOX } from './watch-embed.ts';

const KEY_RE = /^[A-Za-z0-9_-]{6,32}$/;

/** URL do embed do trailer; null para chave ausente ou fora do formato de id do YouTube (a chave vem de terceiro). */
const trailerSrc = (key: string | null | undefined): string | null =>
  key && KEY_RE.test(key) ? `https://www.youtube.com/embed/${key}` : null;

/** Iframe do trailer. `id="trailer"` e `tabIndex={-1}`: o botão "Trailer" das telas rola e foca aqui. */
export function TrailerFrame({ trailerKey }: { trailerKey: string | null | undefined }) {
  const src = trailerSrc(trailerKey);
  if (!src) return null;
  return (
    <Surface id="trailer" tabIndex={-1} depth="flat" padding="none" radius="md" style={{ aspectRatio: '16 / 9', overflow: 'hidden', marginBottom: 'var(--sn-space-5)' }}>
      <iframe
        style={{ width: '100%', height: '100%', border: 'none' }}
        src={src}
        allowFullScreen
        title="Trailer"
        sandbox={EMBED_SANDBOX}
        allow={EMBED_ALLOW}
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </Surface>
  );
}
