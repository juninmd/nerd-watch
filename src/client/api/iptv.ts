import { json } from './index.ts';

export interface IptvCategoryDto {
  id: string;
  name: string;
  count: number;
}

export interface IptvProbeDto {
  status: { active: boolean; expiresAt: string | null; maxConnections: number | null; activeConnections: number | null };
  live: { categories: IptvCategoryDto[]; total: number };
  vod: { categories: IptvCategoryDto[]; total: number; unplayable: number };
}

export interface IptvLogin {
  server: string;
  username: string;
  password: string;
}

/** "Testar conexão": nada é gravado; devolve validade e categorias do servidor. */
export const probeIptv = (login: IptvLogin, signal?: AbortSignal): Promise<IptvProbeDto> =>
  fetch('/api/iptv/probe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(login), signal }).then((r) => json<IptvProbeDto>(r));
