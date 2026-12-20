/** Prévia muda do trailer atrás do destaque da home (estilo Netflix). Lógica sem DOM. */

/** Quanto o título precisa ficar em cena antes de a prévia carregar: passar pelo carrossel não gasta banda. */
export const PREVIEW_DWELL_MS = 1500;

const KEY_RE = /^[A-Za-z0-9_-]{6,32}$/;

/** Embed mudo, sem controles e em laço; a chave vem de terceiro, então fora do formato de id do YouTube vira null. */
export const previewSrc = (key: string | null | undefined): string | null =>
  key && KEY_RE.test(key)
    ? `https://www.youtube-nocookie.com/embed/${key}?autoplay=1&mute=1&controls=0&loop=1&playlist=${key}&playsinline=1&rel=0&modestbranding=1&disablekb=1&iv_load_policy=3`
    : null;

export interface PreviewEnv {
  reducedMotion: boolean;
  /** `navigator.connection.saveData`: quem pediu economia de dados não recebe vídeo sem pedir. */
  saveData: boolean;
  /** `navigator.connection.effectiveType` ('4g', '3g', '2g', 'slow-2g'). */
  effectiveType?: string;
  /** Preferência da pessoa (liga/desliga na tela). */
  enabled: boolean;
  visible: boolean;
}

export const canPreview = (env: PreviewEnv): boolean =>
  env.enabled && env.visible && !env.reducedMotion && !env.saveData && (env.effectiveType === undefined || env.effectiveType === '4g');

/** Referência TMDB do título projetado; só TMDB tem trailer no catálogo. */
export interface TrailerRef {
  mediaType: 'movie' | 'tv';
  id: string;
}

export const trailerRef = (source: string, mediaType: string, sourceId: string): TrailerRef | null =>
  source === 'tmdb' && /^[1-9]\d{0,9}$/.test(sourceId) && (mediaType === 'movie' || mediaType === 'tv')
    ? { mediaType, id: sourceId }
    : null;
