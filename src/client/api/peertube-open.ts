import { getJson } from './http.ts';

export interface OpenPeertubeVideoDto {
  host: string;
  uuid: string;
  name: string;
  durationSeconds: number | null;
  thumbnailUrl: string | null;
  channel: string;
  license: string;
  pageUrl: string;
}

export interface OpenPeertubeDetailDto extends OpenPeertubeVideoDto {
  description: string;
  licenseUrl: string | null;
  /** Nulo quando a instância só serve HLS: aí o vídeo toca pelo embed. */
  videoUrl: string | null;
  embedUrl: string;
}

export const searchOpenPeertube = (q = ''): Promise<OpenPeertubeVideoDto[]> =>
  getJson<{ results: OpenPeertubeVideoDto[] }>(`/api/peertube-open/search?q=${encodeURIComponent(q)}`).then((d) => d.results);

export const getOpenPeertube = (host: string, uuid: string, signal?: AbortSignal): Promise<OpenPeertubeDetailDto> =>
  getJson<OpenPeertubeDetailDto>(`/api/peertube-open/${encodeURIComponent(host)}/${encodeURIComponent(uuid)}`, signal);
