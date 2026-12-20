/** Parte de `screen.orientation` que usamos; `lock` não existe em todo navegador (nem em desktop). */
export interface OrientationLike {
  lock?(orientation: 'landscape'): Promise<void>;
  unlock?(): void;
}

/**
 * No celular, tela cheia do vídeo vira paisagem sozinha (e solta ao sair): sem isso o Android deixa o vídeo
 * pequeno no meio da tela vertical, que é o que vai para a TV quando se espelha a tela. Mouse fica de fora.
 */
export const syncOrientationLock = (fullscreen: boolean, touch: boolean, orientation: OrientationLike | undefined): void => {
  if (!touch || !orientation) return;
  if (fullscreen) void orientation.lock?.('landscape').catch(() => undefined);
  else orientation.unlock?.();
};
