/**
 * Estado de carregamento do vídeo, igual para a barra grande e a minimizada. `readyState < 3` (HAVE_FUTURE_DATA)
 * ou salto em andamento é "carregando"; vídeo pausado ou sem fonte não está esperando nada.
 */
export const isBuffering = (v: Pick<HTMLVideoElement, 'seeking' | 'readyState' | 'paused' | 'ended' | 'networkState'>): boolean => {
  if (v.ended) return false;
  if (v.seeking) return true;
  // networkState 3 = NETWORK_NO_SOURCE: sem src, não há o que esperar.
  return !v.paused && v.readyState < 3 && v.networkState !== 3;
};
