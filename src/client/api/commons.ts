import { json } from './http.ts';

export interface CommonsVideoDto {
  title: string;
  name: string;
  thumbnailUrl: string | null;
  videoUrl: string;
  pageUrl: string;
  description: string;
  license: string;
  licenseUrl: string | null;
  author: string;
}

export const searchCommons = (q = ''): Promise<CommonsVideoDto[]> =>
  fetch(`/api/commons/search?q=${encodeURIComponent(q)}`).then((r) => json<{ results: CommonsVideoDto[] }>(r)).then((d) => d.results);

export type CommonsPublicDomainScope = 'films' | 'all' | 'cc0';

/** Categorias abertas do Commons: filmes em PD, PD em geral ou dedicação CC0 (com subcategorias). */
export const searchCommonsPublicDomain = (q = '', scope: CommonsPublicDomainScope = 'films'): Promise<CommonsVideoDto[]> =>
  fetch(`/api/commons/public-domain?q=${encodeURIComponent(q)}&scope=${scope}`)
    .then((r) => json<{ results: CommonsVideoDto[] }>(r))
    .then((d) => d.results);

export const getCommonsVideo = (title: string, signal?: AbortSignal): Promise<CommonsVideoDto> =>
  fetch(`/api/commons/file?title=${encodeURIComponent(title)}`, { signal }).then((r) => json<CommonsVideoDto>(r));
