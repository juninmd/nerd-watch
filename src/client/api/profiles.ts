import { getJson, json } from './http.ts';
import type { Profile } from '../app/profile.ts';

/** Perfis da casa. Espelha `routes/profiles.ts`. */

const JSON_HEADERS = { 'Content-Type': 'application/json' };

export const listProfiles = (signal?: AbortSignal): Promise<{ items: Profile[] }> => getJson('/api/profiles', signal);

export const createProfile = (name: string, kids = false): Promise<Profile> =>
  fetch('/api/profiles', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ name, kids }) }).then((r) => json<Profile>(r));

export const renameProfile = (id: string, name: string): Promise<Profile> =>
  fetch(`/api/profiles/${encodeURIComponent(id)}`, { method: 'PATCH', headers: JSON_HEADERS, body: JSON.stringify({ name }) }).then((r) =>
    json<Profile>(r),
  );

export const setProfileKids = (id: string, kids: boolean): Promise<Profile> =>
  fetch(`/api/profiles/${encodeURIComponent(id)}`, { method: 'PATCH', headers: JSON_HEADERS, body: JSON.stringify({ kids }) }).then((r) =>
    json<Profile>(r),
  );

export const deleteProfile = async (id: string): Promise<void> => {
  const res = await fetch(`/api/profiles/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!res.ok && res.status !== 404) await json(res);
};
