/**
 * Tela acesa enquanto um vídeo toca (KeepAwake do stream-goat), pela Screen Wake Lock API. Escuta `play`/`pause`
 * de qualquer `<video>` na fase de captura (eventos de mídia não sobem), então vale para o player da barra, o da
 * página e o embutido do Archive. Sem a API (navegador antigo, http), não faz nada.
 */
interface WakeLockSentinelLike {
  release(): Promise<void>;
  addEventListener?(type: 'release', cb: () => void): void;
}

interface WakeLockHost {
  wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> };
}

const isVideo = (el: unknown): el is HTMLVideoElement => (el as Element | null)?.tagName === 'VIDEO';
const isPlayingVideo = (el: unknown): boolean => isVideo(el) && !el.paused && !el.ended;

export const installWakeLock = (doc: Document = document, nav: WakeLockHost = navigator as WakeLockHost): (() => void) => {
  if (!nav.wakeLock) return () => undefined;
  let lock: WakeLockSentinelLike | null = null;
  let wanted = false;
  // Dois `play` seguidos (barra + página) não podem abrir dois pedidos: o primeiro bloqueio ficaria sem dono.
  let pending = false;

  const acquire = () => {
    if (lock || pending || doc.visibilityState !== 'visible') return;
    pending = true;
    nav.wakeLock
      ?.request('screen')
      .then((s) => {
        // A pessoa pausou enquanto o pedido estava em voo: solta na hora.
        if (!wanted) return void s.release().catch(() => undefined);
        lock = s;
        // O sistema pode soltar sozinho (economia de bateria): esquece o bloqueio para pedir de novo no próximo play.
        s.addEventListener?.('release', () => {
          if (lock === s) lock = null;
        });
      })
      .catch(() => undefined)
      .finally(() => {
        pending = false;
      });
  };
  const release = () => {
    const held = lock;
    lock = null;
    if (held) void held.release().catch(() => undefined);
  };
  const anyPlaying = () => [...doc.querySelectorAll('video')].some(isPlayingVideo);

  const onPlay = (e: Event) => {
    if (!isVideo(e.target)) return;
    wanted = true;
    acquire();
  };
  const onStop = (e: Event) => {
    if (!isVideo(e.target)) return;
    wanted = anyPlaying();
    if (!wanted) release();
  };
  // O navegador solta o bloqueio ao trocar de aba; na volta, pede de novo se ainda estiver tocando.
  const onVisible = () => {
    if (doc.visibilityState !== 'visible') {
      lock = null;
      return;
    }
    wanted = anyPlaying();
    if (wanted) acquire();
  };
  // Um `<video>` desmontado tocando não dispara `pause` no documento: a troca de tela confere de novo.
  const onRoute = () => {
    wanted = anyPlaying();
    if (!wanted) release();
  };

  doc.addEventListener('play', onPlay, true);
  doc.addEventListener('pause', onStop, true);
  doc.addEventListener('ended', onStop, true);
  doc.addEventListener('emptied', onStop, true);
  doc.addEventListener('visibilitychange', onVisible);
  doc.defaultView?.addEventListener('hashchange', onRoute);
  return () => {
    doc.defaultView?.removeEventListener('hashchange', onRoute);
    doc.removeEventListener('play', onPlay, true);
    doc.removeEventListener('pause', onStop, true);
    doc.removeEventListener('ended', onStop, true);
    doc.removeEventListener('emptied', onStop, true);
    doc.removeEventListener('visibilitychange', onVisible);
    release();
  };
};
