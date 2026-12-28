import type { SessionOptionDto } from '../api/recommendations.ts';
import { episodeLabel } from '../../shared/episode-label.ts';

/**
 * Lógica pura de "Sessão agora": dado o tempo disponível e os candidatos (filmes da fila e próximos episódios),
 * filtra quem cabe e ordena pelo melhor encaixe. Sem DOM, testável direto.
 */

export type SessionKind = 'all' | 'movie' | 'episode';

export interface SessionFilters {
  minutes: number;
  kind: SessionKind;
  genre: string;
}

export const SESSION_MINUTES = [30, 45, 60, 90, 120, 150, 180, 240] as const;
export const DEFAULT_SESSION_MINUTES = 120;

/** Minutos do endereço/controle: fora da lista de atalhos cai no padrão em vez de gerar sessão absurda. */
export const parseSessionMinutes = (raw: string | null | undefined): number => {
  const n = Number(raw);
  return (SESSION_MINUTES as readonly number[]).includes(n) ? n : DEFAULT_SESSION_MINUTES;
};

export interface SessionPick {
  item: SessionOptionDto;
  runtimeMinutes: number;
  leftoverMinutes: number;
  fillPercent: number;
}

const matchesContext = (item: SessionOptionDto, filters: Pick<SessionFilters, 'kind' | 'genre'>): boolean =>
  (filters.kind === 'all' || item.kind === filters.kind) && (filters.genre === '' || item.genres.includes(filters.genre));

/** Candidatos que passam em tipo/gênero, mesmo com duração desconhecida (para contar quem ficou de fora). */
const matchingContext = (items: readonly SessionOptionDto[], filters: Pick<SessionFilters, 'kind' | 'genre'>): SessionOptionDto[] =>
  items.filter((item) => matchesContext(item, filters));

/** Cabe no tempo: duração conhecida, positiva e menor ou igual ao tempo disponível. Igual ao limite entra. */
export const fitsSession = (item: SessionOptionDto, minutes: number): boolean =>
  item.runtimeMinutes !== null && item.runtimeMinutes > 0 && item.runtimeMinutes <= minutes;

export const filterSessionOptions = (items: readonly SessionOptionDto[], filters: SessionFilters): SessionOptionDto[] =>
  matchingContext(items, filters).filter((item) => fitsSession(item, filters.minutes));

/**
 * Ordena pelo menor tempo sobrando (quem enche melhor o bloqueio), empata por nota do catálogo e depois nome.
 * `limit` corta a lista; o teto não esconde os primeiros colocados.
 */
export const rankSessionOptions = (
  items: readonly SessionOptionDto[],
  filters: SessionFilters,
  limit = 6,
): SessionPick[] =>
  filterSessionOptions(items, filters)
    .map((item): SessionPick => {
      const runtimeMinutes = item.runtimeMinutes as number;
      return {
        item,
        runtimeMinutes,
        leftoverMinutes: filters.minutes - runtimeMinutes,
        fillPercent: Math.round((runtimeMinutes / filters.minutes) * 100),
      };
    })
    .sort(
      (a, b) =>
        a.leftoverMinutes - b.leftoverMinutes ||
        (b.item.voteAverage ?? -1) - (a.item.voteAverage ?? -1) ||
        a.item.title.localeCompare(b.item.title, 'pt-BR'),
    )
    .slice(0, Math.max(0, limit));

/** Quantos candidatos de tipo/gênero ficaram de fora só por não terem duração no catálogo. */
export const missingRuntimeCount = (items: readonly SessionOptionDto[], filters: Pick<SessionFilters, 'kind' | 'genre'>): number =>
  matchingContext(items, filters).filter((item) => item.runtimeMinutes === null || item.runtimeMinutes <= 0).length;

export const sessionGenres = (items: readonly SessionOptionDto[]): string[] =>
  [...new Set(items.flatMap((item) => item.genres))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

/** `128` → `2h08`, `120` → `2h`, `45` → `45 min`. */
export const formatSessionMinutes = (minutes: number): string => {
  const total = Math.max(0, Math.round(minutes));
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return rest === 0 ? `${hours}h` : `${hours}h${String(rest).padStart(2, '0')}`;
};

export const episodeCode = (episode: NonNullable<SessionOptionDto['episode']>): string =>
  episodeLabel(episode.seasonNumber, episode.episodeNumber, `T${episode.seasonNumber} E${episode.episodeNumber}`);

/** Linha curta do cartão: tipo/episódio, duração e sobra (ou "no limite"). */
export const sessionPickMeta = (pick: SessionPick): string => {
  const head = pick.item.episode ? episodeCode(pick.item.episode) : 'Filme';
  const left = pick.leftoverMinutes === 0 ? 'no limite' : `sobra ${formatSessionMinutes(pick.leftoverMinutes)}`;
  return `${head} · ${formatSessionMinutes(pick.runtimeMinutes)} · ${left}`;
};
