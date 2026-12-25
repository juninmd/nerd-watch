import type { SessionOptionDto } from '../api/recommendations.ts';
import { filterSessionOptions } from '../session/session-model.ts';

const SHORT_MINUTES = 90;
const SHORT_MAX = 12;

/** Filmes curtos da lista "quero ver", na ordem em que entraram: duração desconhecida fica de fora em vez de chutar. */
export const shortFilms = (items: readonly SessionOptionDto[]): SessionOptionDto[] =>
  filterSessionOptions(items, { minutes: SHORT_MINUTES, kind: 'movie', genre: '' }).slice(0, SHORT_MAX);
