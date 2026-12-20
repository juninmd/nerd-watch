import { json } from './http.ts';
import type { PartyStateDto } from '../party/party-sync.ts';

/** Assistir junto. Espelha `routes/party.ts`. A chave de membro vai no cabeçalho `X-NW-Party`. */

export interface PartyMessageDto {
  id: number;
  from: string;
  text: string;
  at: number;
  system: boolean;
}

export interface PartySnapshotDto {
  now: number;
  media: { src: string; title: string };
  state: PartyStateDto;
  messages: PartyMessageDto[];
  members: Array<{ name: string; host: boolean; you: boolean }>;
}

/** Resposta de erro com o status: 410 (sessão terminou) e 403 (fora da sala) encerram a tela. */
export class PartyApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const headers = (key?: string): Record<string, string> => ({
  'Content-Type': 'application/json',
  ...(key ? { 'X-NW-Party': key } : {}),
});

const check = async <T>(res: Response): Promise<T> => {
  if (res.ok) return (res.status === 204 ? undefined : await res.json()) as T;
  const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
  throw new PartyApiError(typeof body?.error === 'string' ? body.error : `erro ${res.status}`, res.status);
};

const base = (id: string) => `/api/party/${encodeURIComponent(id)}`;

export const createParty = (input: {
  media: { src: string; title: string };
  name: string;
  position: number;
  playing: boolean;
}): Promise<{ id: string; secret: string; memberKey: string }> =>
  fetch('/api/party', { method: 'POST', headers: headers(), body: JSON.stringify(input) }).then((r) => json(r));

export const joinParty = (id: string, secret: string, name: string): Promise<{ memberKey: string; media: { src: string; title: string } }> =>
  fetch(`${base(id)}/join`, { method: 'POST', headers: headers(), body: JSON.stringify({ secret, name }) }).then((r) => check(r));

export const getParty = (id: string, key: string, since: number, signal?: AbortSignal): Promise<PartySnapshotDto> =>
  fetch(`${base(id)}?since=${since}`, { headers: headers(key), signal }).then((r) => check(r));

export const putPartyState = (id: string, key: string, state: { playing: boolean; position: number; rate: number }): Promise<PartyStateDto> =>
  fetch(`${base(id)}/state`, { method: 'PUT', headers: headers(key), body: JSON.stringify(state) }).then((r) => check(r));

export const sayInParty = (id: string, key: string, text: string): Promise<PartyMessageDto> =>
  fetch(`${base(id)}/chat`, { method: 'POST', headers: headers(key), body: JSON.stringify({ text }) }).then((r) => check(r));

export const leaveParty = (id: string, key: string, keepalive = false): Promise<void> =>
  fetch(`${base(id)}/me`, { method: 'DELETE', headers: headers(key), keepalive }).then((r) => check(r));
