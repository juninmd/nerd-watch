import { getJson } from './http.ts';

export interface NasaVideoDto {
  nasaId: string;
  title: string;
  description: string;
  year: string | null;
  thumbnailUrl: string | null;
  pageUrl: string;
  center: string;
}

export interface NasaDetailDto extends NasaVideoDto {
  videoUrl: string;
  subtitleUrl: string | null;
  license: string;
}

export const searchNasa = (q = ''): Promise<NasaVideoDto[]> =>
  getJson<{ results: NasaVideoDto[] }>(`/api/nasa/search?q=${encodeURIComponent(q)}`).then((d) => d.results);

export const getNasaVideo = (nasaId: string, signal?: AbortSignal): Promise<NasaDetailDto> =>
  getJson<NasaDetailDto>(`/api/nasa/${encodeURIComponent(nasaId)}`, signal);
