import { getJson, json } from './http.ts';
import type { Profile } from '../app/profile.ts';
import { pinHeaders } from '../app/house-pin.ts';

/** Perfis da casa. Espelha `routes/profiles.ts`. */

const JSON_HEADERS = { 'Content-Type': 'application/json' };
/** Com PIN da casa, toda mudança de perfil leva o PIN já digitado nesta aba. */
const headers = (): Record<string, string> => ({ ...JSON_HEADERS, ...pinHeaders() });

export const listProfiles = (signal?: AbortSignal): Promise<{ items: Profile[]; pinSet?: boolean }> => getJson('/api/profiles', signal);

export const createProfile = (name: string, kids = false): Promise<Profile> =>
  fetch('/api/profiles', { method: 'POST', headers: headers(), body: JSON.stringify({ name, kids }) }).then((r) => json<Profile>(r));

export const renameProfile = (id: string, name: string): Promise<Profile> =>
  fetch(`/api/profiles/${encodeURIComponent(id)}`, { method: 'PATCH', headers: headers(), body: JSON.stringify({ name }) }).then((r) =>
    json<Profile>(r),
  );

export const setProfileKids = (id: string, kids: boolean): Promise<Profile> =>
  fetch(`/api/profiles/${encodeURIComponent(id)}`, { method: 'PATCH', headers: headers(), body: JSON.stringify({ kids }) }).then((r) =>
    json<Profile>(r),
  );

export const deleteProfile = async (id: string): Promise<void> => {
  const res = await fetch(`/api/profiles/${encodeURIComponent(id)}`, { method: 'DELETE', headers: pinHeaders() });
  if (!res.ok && res.status !== 404) await json(res);
};

/** Confere o PIN da casa: `ok`, `wrong` ou `busy` (muitas tentativas no último minuto). */
export const checkHousePin = async (pin: string): Promise<'ok' | 'wrong' | 'busy'> => {
  const res = await fetch('/api/profiles/pin/check', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ pin }) });
  if (res.status === 204) return 'ok';
  if (res.status === 429) return 'busy';
  if (res.status === 403) return 'wrong';
  await json(res);
  return 'wrong';
};

/** Define, troca (`pin`) ou remove (`null`) o PIN da casa. Com PIN já definido, pede o atual no cabeçalho. */
export const saveHousePin = (pin: string | null): Promise<{ pinSet: boolean }> =>
  fetch('/api/profiles/pin', { method: 'PUT', headers: headers(), body: JSON.stringify({ pin }) }).then((r) => json<{ pinSet: boolean }>(r));
