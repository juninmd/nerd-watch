/**
 * Regras puras do "assistir junto" no navegador: relógio do servidor, onde o vídeo deveria estar e o que fazer para
 * chegar lá. Sem DOM, para testar sem navegador. `party-session.ts` liga isto no `<video>`.
 */

import { isShareableApiPath } from '../../shared/party-media.ts';

export interface PartyStateDto {
  playing: boolean;
  position: number;
  rate: number;
  at: number;
  version: number;
  by: string;
}

/** Diferença maior que isto depois de uma mudança combinada (play, pausa, pulo): vai direto ao ponto. */
export const SEEK_ON_CHANGE_S = 0.4;
/** Sem mudança combinada, só corrige quem já escorregou isto (buffer, aba em segundo plano). */
export const SEEK_ON_DRIFT_S = 1.5;

/**
 * Diferença do relógio do servidor para o daqui, pelo meio da ida e volta. Com várias medidas, fica a da ida e volta
 * mais curta: é a que menos erra.
 */
export interface ClockSample {
  offset: number;
  rtt: number;
}

export const clockSample = (sentAt: number, receivedAt: number, serverNow: number): ClockSample => {
  const rtt = Math.max(0, receivedAt - sentAt);
  return { offset: serverNow - (sentAt + rtt / 2), rtt };
};

export const betterClock = (prev: ClockSample | null, next: ClockSample): ClockSample => (!prev || next.rtt <= prev.rtt ? next : prev);

/** Onde o vídeo deveria estar agora, no relógio do servidor. */
export const targetPosition = (state: PartyStateDto, serverNow: number): number =>
  state.playing ? state.position + (Math.max(0, serverNow - state.at) / 1000) * state.rate : state.position;

export interface LocalPlayback {
  currentTime: number;
  paused: boolean;
  rate: number;
  duration: number | null;
}

export interface SyncActions {
  seek: number | null;
  play: boolean | null;
  rate: number | null;
}

/** O que mudar no vídeo daqui para ele bater com o estado da sala. Nada a fazer: tudo `null`. */
export const reconcile = (local: LocalPlayback, state: PartyStateDto, serverNow: number, changed: boolean): SyncActions => {
  let target = targetPosition(state, serverNow);
  if (local.duration !== null && Number.isFinite(local.duration)) target = Math.min(target, Math.max(0, local.duration - 0.25));
  const limit = changed ? SEEK_ON_CHANGE_S : SEEK_ON_DRIFT_S;
  return {
    seek: Math.abs(local.currentTime - target) > limit ? target : null,
    play: state.playing === local.paused ? state.playing : null,
    rate: Math.abs(local.rate - state.rate) > 0.001 ? state.rate : null,
  };
};

/** Formato do convite: `#/party/<sala>/<segredo>`. O segredo fica no fragmento, que nunca vai para o servidor em log. */
const INVITE_RE = /^#\/party\/([A-Za-z0-9_-]{12})\/([A-Za-z0-9_-]{43})$/;

export const parseInvite = (hash: string): { id: string; secret: string } | null => {
  const m = INVITE_RE.exec(hash);
  return m ? { id: m[1] as string, secret: m[2] as string } : null;
};

export const inviteLink = (origin: string, id: string, secret: string): string => `${origin}/#/party/${id}/${secret}`;

/** Endereço aberto pelo próprio aparelho: o amigo não chega nele. */
export const isLoopbackHost = (hostname: string): boolean =>
  hostname === 'localhost' || hostname === '::1' || hostname === '[::1]' || /^127\./.test(hostname) || hostname === '0.0.0.0';

/**
 * O que o convidado consegue abrir do vídeo do anfitrião: caminho de vídeo deste servidor (torrent, Telegram, pasta,
 * conversão) ou o próprio endereço se é https de outro site. Arquivo só deste aparelho (`blob:`) não serve.
 */
export const shareableSrc = (src: string, origin: string): string | null => {
  let url: URL;
  try {
    url = new URL(src, origin);
  } catch {
    return null;
  }
  // Só a mesma origem (host e porta) é "este servidor"; outra porta do loopback é outro programa.
  if (url.origin === origin) {
    const path = `${url.pathname}${url.search}`;
    return isShareableApiPath(path) ? path : null;
  }
  return url.protocol === 'https:' ? url.href : null;
};
