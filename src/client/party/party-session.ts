import { getParty, leaveParty, PartyApiError, type PartyMessageDto, type PartySnapshotDto, putPartyState, sayInParty } from '../api/party.ts';
import { betterClock, type ClockSample, clockSample, type PartyStateDto, reconcile } from './party-sync.ts';

/**
 * Uma pessoa numa sala do "assistir junto": pergunta ao servidor a cada segundo o que mudou (estado, chat, quem está),
 * acerta o `<video>` daqui e avisa a sala quando quem está aqui dá play, pausa, pula ou muda a velocidade.
 *
 * Funciona igual para anfitrião e convidado; só muda o `<video>` que recebe. Polling em vez de WebSocket porque no app
 * desktop o `/api` passa por IPC, que não carrega conexão aberta.
 */

export const POLL_MS = 1000;
export const RETRY_MS = 3000;
/** Eventos do `<video>` causados pelo próprio acerto não voltam para a sala como se fossem da pessoa. */
export const SUPPRESS_MS = 1200;
/** Play, pausa e pulo chegam em rajada (seeking, seeked, play): manda só o último. */
export const SEND_DEBOUNCE_MS = 200;
/** Pedido sem resposta por este tempo conta como falha: a sala não fica presa esperando uma rede que travou. */
export const REQUEST_TIMEOUT_MS = 10_000;
/** Correção por deriva no máximo uma vez neste intervalo: internet lenta não fica pulando o vídeo a cada segundo. */
export const DRIFT_SEEK_GAP_MS = 5000;

export type PartyStatus = 'connecting' | 'live' | 'reconnecting' | 'ended';

export interface PartyView {
  status: PartyStatus;
  messages: PartyMessageDto[];
  members: PartySnapshotDto['members'];
  /** Por que acabou (sessão encerrada, vídeo trocado, saiu). */
  endedReason: string | null;
  /** O navegador barrou o play sem toque: a tela mostra um botão para tocar junto. */
  needsTap: boolean;
  media: PartySnapshotDto['media'] | null;
  /** A sala ainda existe e dá para entrar de novo com o mesmo convite (saiu por conta própria ou caiu por inatividade). */
  canRejoin: boolean;
}

export interface PartyApi {
  get: typeof getParty;
  put: typeof putPartyState;
  say: typeof sayInParty;
  leave: typeof leaveParty;
}

export interface PartySessionOptions {
  id: string;
  memberKey: string;
  video: () => HTMLVideoElement | null;
  onChange: (view: PartyView) => void;
  /** Anfitrião: motivo para encerrar (ex.: trocou de vídeo), conferido a cada volta. */
  shouldEnd?: () => string | null;
  api?: PartyApi;
  now?: () => number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
}

const HISTORY_KEEP = 200;

/** Texto para a pessoa quando a sala some (410) ou ela deixou de fazer parte (403, ex.: caiu por inatividade). */
const endedText = (status: number): string =>
  status === 410 ? 'A sessão terminou: quem abriu encerrou ou fechou o vídeo.' : 'Você saiu da sessão por ficar um tempo sem conexão.';
const LOCAL_EVENTS = ['play', 'pause', 'seeked', 'ratechange'] as const;

export const createPartySession = (opts: PartySessionOptions) => {
  const api: PartyApi = opts.api ?? { get: getParty, put: putPartyState, say: sayInParty, leave: leaveParty };
  const now = opts.now ?? Date.now;
  const setTimer = opts.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clearTimer = opts.clearTimer ?? ((h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>));

  let view: PartyView = { status: 'connecting', messages: [], members: [], endedReason: null, needsTap: false, media: null, canRejoin: false };
  let state: PartyStateDto | null = null;
  let version = 0;
  let lastMessage = 0;
  let clock: ClockSample | null = null;
  let clockAge = 0;
  let suppressUntil = 0;
  /**
   * Para onde nós mesmos mandamos o vídeo: o `seeked` que chega perto daí é eco nosso (mesmo fora da janela, se o
   * vídeo demora). Se a pessoa pulou no meio, o `seeked` chega longe e vai para a sala.
   */
  let ownSeekTarget: number | null = null;
  let lastDriftSeek = 0;
  /** Mudança da sala que chegou enquanto uma nossa ia: aplica assim que a nossa voltar. */
  let pendingChanged = false;
  let timer: unknown;
  let sendTimer: unknown;
  /** Mudanças daqui ainda indo para a sala: enquanto isso, a resposta de uma volta não desfaz o que a pessoa fez. */
  let inFlight = 0;
  let stopped = false;
  let bound: HTMLVideoElement | null = null;

  const emit = (patch: Partial<PartyView>): void => {
    view = { ...view, ...patch };
    opts.onChange(view);
  };

  const serverNow = (): number => now() + (clock?.offset ?? 0);

  const end = (reason: string, canRejoin = false): void => {
    if (stopped) return;
    stopped = true;
    if (timer !== undefined) clearTimer(timer);
    if (sendTimer !== undefined) clearTimer(sendTimer);
    unbind();
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
    emit({ status: 'ended', endedReason: reason, needsTap: false, canRejoin });
  };

  const apply = (changed: boolean): void => {
    const video = opts.video();
    if (!video || !state || video.readyState < 1) return;
    const duration = Number.isFinite(video.duration) ? video.duration : null;
    const act = reconcile({ currentTime: video.currentTime, paused: video.paused, rate: video.playbackRate, duration }, state, serverNow(), changed);
    // Deriva com o vídeo ainda carregando: pular de novo só recomeça o carregamento. Espera ele andar.
    if (!changed && act.seek !== null && (video.readyState < 3 || now() - lastDriftSeek < DRIFT_SEEK_GAP_MS)) act.seek = null;
    if (act.seek === null && act.play === null && act.rate === null) return;
    suppressUntil = now() + SUPPRESS_MS;
    if (act.rate !== null) video.playbackRate = act.rate;
    if (act.seek !== null) {
      if (!changed) lastDriftSeek = now();
      ownSeekTarget = act.seek;
      video.currentTime = act.seek;
    }
    if (act.play === true) {
      video.play().then(
        () => view.needsTap && emit({ needsTap: false }),
        (err: unknown) => {
          if ((err as { name?: string })?.name === 'NotAllowedError') emit({ needsTap: true });
        },
      );
    } else if (act.play === false) video.pause();
  };

  const matchesRoom = (): boolean => {
    const video = opts.video();
    if (!video || !state) return true;
    const duration = Number.isFinite(video.duration) ? video.duration : null;
    const act = reconcile({ currentTime: video.currentTime, paused: video.paused, rate: video.playbackRate, duration }, state, serverNow(), false);
    return act.seek === null && act.play === null && act.rate === null;
  };

  const withTimeout = <T>(p: Promise<T>): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const h = setTimer(() => reject(new Error('a sala não respondeu')), REQUEST_TIMEOUT_MS);
      p.then(
        (v) => {
          clearTimer(h);
          resolve(v);
        },
        (err: unknown) => {
          clearTimer(h);
          reject(err);
        },
      );
    });

  const busy = (): boolean => sendTimer !== undefined || inFlight > 0;

  const send = (): void => {
    const video = opts.video();
    if (!video || stopped) return;
    const local = { playing: !video.paused, position: video.currentTime, rate: video.playbackRate };
    inFlight += 1;
    withTimeout(api.put(opts.id, opts.memberKey, local)).then(
      (next) => {
        inFlight -= 1;
        // A versão nova é a nossa: não reaplica o que acabou de sair daqui.
        if (next.version >= version) {
          state = next;
          version = next.version;
        }
      },
      (err: unknown) => {
        inFlight -= 1;
        if (err instanceof PartyApiError && (err.status === 410 || err.status === 403)) end(endedText(err.status), err.status === 403);
      },
    );
  };

  const onLocal = (event: Event): void => {
    if (event.type === 'seeked' && ownSeekTarget !== null) {
      const target = ownSeekTarget;
      ownSeekTarget = null;
      const video = opts.video();
      if (video && Math.abs(video.currentTime - target) < 1) return;
    }
    if (stopped) return;
    // Logo depois de um acerto nosso, evento que deixa o vídeo igual à sala é eco dele; diferente é a pessoa mexendo.
    if (now() < suppressUntil && matchesRoom()) return;
    if (sendTimer !== undefined) clearTimer(sendTimer);
    sendTimer = setTimer(() => {
      sendTimer = undefined;
      send();
    }, SEND_DEBOUNCE_MS);
  };

  const bind = (): void => {
    const video = opts.video();
    if (video === bound) return;
    unbind();
    bound = video;
    for (const ev of LOCAL_EVENTS) bound?.addEventListener(ev, onLocal);
    // Vídeo recém-ligado (ou trocado de elemento) entra no ponto da sala.
    apply(true);
  };

  function unbind(): void {
    for (const ev of LOCAL_EVENTS) bound?.removeEventListener(ev, onLocal);
    bound = null;
  }

  let polling = false;
  const poll = async (): Promise<void> => {
    if (stopped || polling) return;
    polling = true;
    try {
      await pollOnce();
    } finally {
      polling = false;
    }
  };

  const pollOnce = async (): Promise<void> => {
    const reason = opts.shouldEnd?.();
    if (reason) {
      void api.leave(opts.id, opts.memberKey).catch(() => undefined);
      end(reason);
      return;
    }
    const sentAt = now();
    try {
      const snap = await withTimeout(api.get(opts.id, opts.memberKey, lastMessage));
      if (stopped) return;
      // A melhor medida do relógio envelhece: a cada minuto recomeça, para acompanhar a rede de agora.
      if (now() - clockAge > 60_000) {
        clock = null;
        clockAge = now();
      }
      clock = betterClock(clock, clockSample(sentAt, now(), snap.now));
      // Resposta que saiu antes da nossa última mudança chegar traz uma versão mais velha: não volta no tempo.
      const stale = snap.state.version < version;
      const changed = !stale && snap.state.version !== version;
      if (!stale) {
        state = snap.state;
        version = snap.state.version;
      }
      const fresh = snap.messages.filter((m) => m.id > lastMessage);
      if (fresh.length) lastMessage = fresh[fresh.length - 1]?.id ?? lastMessage;
      emit({
        status: 'live',
        media: snap.media,
        members: snap.members,
        messages: fresh.length ? [...view.messages, ...fresh].slice(-HISTORY_KEEP) : view.messages,
      });
      bind();
      if (busy()) pendingChanged ||= changed;
      else {
        apply(changed || pendingChanged);
        pendingChanged = false;
      }
      timer = setTimer(() => void poll(), POLL_MS);
    } catch (err) {
      if (err instanceof PartyApiError && (err.status === 410 || err.status === 403)) {
        end(endedText(err.status), err.status === 403);
        return;
      }
      if (stopped) return;
      emit({ status: 'reconnecting' });
      timer = setTimer(() => void poll(), RETRY_MS);
    }
  };

  // Aba que volta ao primeiro plano (o navegador segura o timer em segundo plano) acerta na hora, sem esperar a volta.
  const onVisible = (): void => {
    if (typeof document === 'undefined' || document.hidden || stopped || polling) return;
    if (timer !== undefined) clearTimer(timer);
    void poll();
  };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);

  void poll();

  return {
    view: (): PartyView => view,
    /** Mensagem no chat; devolve o erro em texto para a tela mostrar, ou null se foi. */
    async say(text: string): Promise<string | null> {
      try {
        const msg = await api.say(opts.id, opts.memberKey, text);
        if (msg.id > lastMessage) {
          lastMessage = msg.id;
          emit({ messages: [...view.messages, msg].slice(-HISTORY_KEEP) });
        }
        return null;
      } catch (err) {
        if (err instanceof PartyApiError && (err.status === 410 || err.status === 403)) end(endedText(err.status), err.status === 403);
        return err instanceof Error ? err.message : 'não foi possível mandar';
      }
    },
    /** Toque da pessoa depois de o navegador barrar o play: agora pode tocar com som. */
    tapToPlay(): void {
      const video = opts.video();
      if (!video) return;
      void video.play().then(() => emit({ needsTap: false }), () => undefined);
      apply(true);
    },
    /** Sai da sala (o anfitrião saindo encerra para todos). */
    leave(reason: string, keepalive = false): void {
      if (stopped) return;
      void api.leave(opts.id, opts.memberKey, keepalive).catch(() => undefined);
      end(reason, true);
    },
  };
};

export type PartySession = ReturnType<typeof createPartySession>;
