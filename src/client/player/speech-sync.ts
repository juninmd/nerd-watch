import { type CueSpan, estimateSpeechOffset, FRAME_MS, MIN_FRAMES, settleOffset, type SpeechEstimate } from './speech-align.ts';

/**
 * Quando ouvir, quando decidir e quando desistir da sincronia pela fala. Sem DOM: a fonte de áudio e o relógio
 * entram por parâmetro, então os testes rodam o fluxo inteiro com áudio sintético.
 */

/** O que o player mede: energia por quadro, ouvida enquanto o vídeo toca. */
export interface SpeechSource {
  start(): void;
  stop(): void;
  /** Esquece o que ouviu (vídeo novo). */
  clear(): void;
  frames(): ReadonlyMap<number, number>;
  /** Por que não dá para ouvir este vídeo (navegador sem captura, fonte de outro site); null se dá. */
  blocked(): 'browser' | 'source' | null;
}

export type SpeechStatus =
  | { kind: 'off' }
  | { kind: 'idle' }
  | { kind: 'listening'; heardMs: number }
  | { kind: 'synced'; offsetMs: number }
  | { kind: 'manual' }
  | { kind: 'saved' }
  | { kind: 'blocked'; reason: 'browser' | 'source' }
  | { kind: 'gave-up' };

/** Intervalo entre palpites. Cada palpite custa alguns ms de CPU; a fala não muda de lugar em segundos. */
export const CHECK_EVERY_MS = 15_000;
/** Depois de 15 min de áudio sem acordo, a legenda provavelmente é de outro corte: para de ouvir. */
export const MAX_FRAMES = Math.round((15 * 60_000) / FRAME_MS);

export interface SpeechSyncDeps {
  source: SpeechSource;
  /** Aplica o deslocamento achado (ms, positivo atrasa a legenda). */
  onSync(offsetMs: number): void;
  onChange(): void;
  estimate?: (spans: readonly CueSpan[], frames: ReadonlyMap<number, number>) => SpeechEstimate | null;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

export interface SpeechSync {
  /** Legenda em exibição (tempos originais, sem atraso). Null: nenhuma legenda na tela. */
  setCues(spans: CueSpan[] | null): void;
  setEnabled(on: boolean): void;
  /** O usuário mexeu no atraso: a escolha dele vale mais que o palpite, então para de ajustar neste vídeo. */
  userAdjusted(): void;
  /**
   * Vídeo novo: esquece áudio, palpites e o ajuste manual. `saved`: o título já tem atraso guardado (feito à mão ou
   * pelas falas antes), então não há o que ajustar.
   */
  reset(saved?: boolean): void;
  status(): SpeechStatus;
  /** Força um palpite agora (testes e o fim do vídeo). */
  check(): void;
}

export const createSpeechSync = (deps: SpeechSyncDeps): SpeechSync => {
  const estimate = deps.estimate ?? estimateSpeechOffset;
  const setTimer = deps.setTimer ?? ((fn: () => void, ms: number) => setInterval(fn, ms));
  const clearTimer = deps.clearTimer ?? ((h: unknown) => clearInterval(h as ReturnType<typeof setInterval>));
  let enabled = true;
  let spans: CueSpan[] | null = null;
  let previous: number | null = null;
  let manual = false;
  let saved = false;
  let synced: number | null = null;
  /** Quadros ouvidos no último palpite: sem áudio novo (pausado), outro palpite seria o mesmo dado contado duas vezes. */
  let lastSize = -1;
  let gaveUp = false;
  let timer: unknown;

  const halt = (): void => {
    if (timer !== undefined) clearTimer(timer);
    timer = undefined;
    deps.source.stop();
  };

  const status = (): SpeechStatus => {
    if (!enabled) return { kind: 'off' };
    if (manual) return { kind: 'manual' };
    if (saved) return { kind: 'saved' };
    if (synced !== null) return { kind: 'synced', offsetMs: synced };
    const blocked = deps.source.blocked();
    if (blocked) return { kind: 'blocked', reason: blocked };
    if (gaveUp) return { kind: 'gave-up' };
    if (!spans?.length) return { kind: 'idle' };
    return { kind: 'listening', heardMs: deps.source.frames().size * FRAME_MS };
  };

  const check = (): void => {
    if (!enabled || manual || saved || synced !== null || gaveUp || !spans?.length) return;
    if (deps.source.blocked()) {
      halt();
      deps.onChange();
      return;
    }
    const frames = deps.source.frames();
    if (frames.size === lastSize) return;
    lastSize = frames.size;
    if (frames.size >= MIN_FRAMES) {
      const found = estimate(spans, frames);
      if (found) {
        const decided = settleOffset(previous, found.offsetMs);
        previous = found.offsetMs;
        if (decided !== null) {
          synced = decided;
          halt();
          deps.onSync(decided);
        }
      } else previous = null;
    }
    if (synced === null && frames.size >= MAX_FRAMES) {
      gaveUp = true;
      halt();
    }
    deps.onChange();
  };

  /** Ouve só quando há o que alinhar: sem legenda, ligada e ainda sem decisão. */
  const arm = (): void => {
    const wanted = enabled && !manual && !saved && synced === null && !gaveUp && Boolean(spans?.length);
    if (!wanted) {
      halt();
      return;
    }
    deps.source.start();
    if (timer === undefined) timer = setTimer(check, CHECK_EVERY_MS);
  };

  return {
    setCues: (next) => {
      spans = next;
      // Legenda nova tem tempos próprios: a decisão da anterior não vale para ela, mas o áudio ouvido continua valendo.
      previous = null;
      lastSize = -1;
      synced = null;
      gaveUp = false;
      arm();
      deps.onChange();
    },
    setEnabled: (on) => {
      enabled = on;
      arm();
      deps.onChange();
    },
    userAdjusted: () => {
      if (manual) return;
      manual = true;
      halt();
      deps.onChange();
    },
    reset: (hasSaved = false) => {
      halt();
      deps.source.clear();
      spans = null;
      previous = null;
      lastSize = -1;
      manual = false;
      saved = hasSaved;
      synced = null;
      gaveUp = false;
      deps.onChange();
    },
    status,
    check,
  };
};

/** Frase do menu de legendas para cada estado. */
export const speechStatusText = (s: SpeechStatus, format: (ms: number) => string): string => {
  switch (s.kind) {
    case 'off':
      return 'Desligada.';
    case 'idle':
      return 'Liga sozinha quando houver legenda na tela.';
    case 'listening': {
      const heard = Math.floor(s.heardMs / 1000);
      const need = Math.ceil((MIN_FRAMES * FRAME_MS) / 1000);
      return heard < need ? `Ouvindo as falas (${heard} de ${need} s)…` : `Comparando a legenda com as falas (${heard} s ouvidos)…`;
    }
    case 'synced':
      return s.offsetMs === 0 ? 'A legenda já estava no tempo das falas.' : `Ajustada pelas falas: ${format(s.offsetMs)}.`;
    case 'manual':
      return 'Você ajustou à mão; a sincronia automática parou neste vídeo.';
    case 'saved':
      return 'Usando o ajuste já guardado para este título.';
    case 'blocked':
      return s.reason === 'browser'
        ? 'Este navegador não deixa ouvir o vídeo. Funciona no Chrome, no Edge e em outros baseados no Chromium.'
        : 'Esta fonte vem de outro site e o navegador não deixa ouvir o áudio dela.';
    case 'gave-up':
      return 'Não deu para casar a legenda com as falas. Ela pode ser de outra versão do vídeo.';
  }
};
