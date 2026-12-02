import type { LibraryViewQuery } from '../../server/saved-views/schema.ts';
import type { SavedViewDto, SmartCountDto } from '../api/saved-views.ts';

/**
 * Listas inteligentes: cada visão salva da biblioteca vira uma lista que se atualiza sozinha, porque o filtro é
 * reavaliado sobre a biblioteca atual. Sem tabela nova: criar, renomear e apagar continuam na barra de visões.
 */

const STATUS_TEXT: Record<LibraryViewQuery['status'], string> = {
  all: 'Qualquer status',
  want: 'Quero ver',
  watching: 'Assistindo',
  watched: 'Assistidos',
  dropped: 'Abandonados',
};

const SOURCE_TEXT: Record<LibraryViewQuery['source'], string> = {
  all: '',
  tmdb: 'TMDB',
  archive: 'Domínio público',
  tvmaze: 'TVmaze',
  anilist: 'AniList',
  telegram: 'Telegram',
  manual: 'Adicionados à mão',
};

const SORT_TEXT: Record<LibraryViewQuery['sort'], string> = { recent: 'mais recentes', title: 'por nome', rating: 'melhor nota' };

/** "Assistindo · TMDB · melhor nota": a regra em palavras, para a pessoa saber o que a lista pega. */
export const describeQuery = (q: LibraryViewQuery): string => [STATUS_TEXT[q.status], SOURCE_TEXT[q.source], SORT_TEXT[q.sort]].filter(Boolean).join(' · ');

export interface SmartList {
  id: string;
  name: string;
  rule: string;
  count: number;
  covers: Array<string | null>;
}

/** Junta cada visão com a contagem e as capas que o servidor calculou; visão sem contagem (criada agora) vale 0. */
export const smartLists = (views: SavedViewDto[], counts: SmartCountDto[]): SmartList[] => {
  const byId = new Map(counts.map((c) => [c.id, c]));
  return views.map((v) => ({ id: v.id, name: v.name, rule: describeQuery(v.query), count: byId.get(v.id)?.count ?? 0, covers: byId.get(v.id)?.covers ?? [] }));
};
