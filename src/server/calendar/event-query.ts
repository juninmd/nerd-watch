import type { CalendarEntry } from '../repo/calendar.ts';
import type { MediaType, TitleSource } from '../types.ts';

/** Validação da query de um evento avulso da Agenda (`/api/calendar/event.ics`). Pura, sem banco nem rede. */

const TITLE_SOURCES: readonly TitleSource[] = ['tmdb', 'archive', 'telegram', 'tvmaze', 'anilist', 'manual'];
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const hasControl = (value: string): boolean => {
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
};

/** Texto obrigatório: sem controles (evita injeção de linha), sem espaços nas pontas e dentro do teto. */
const requiredText = (params: URLSearchParams, key: string, max: number): string | null => {
  const raw = params.get(key);
  if (raw === null) return null;
  const value = raw.trim();
  if (value === '' || value.length > max || hasControl(value)) return null;
  return value;
};

const isIsoDay = (value: string): boolean => {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

/** Inteiro curto (`0` a `9999`), sem sinal, zero à esquerda ou lixo. O zero vale: a TMDB numera os especiais como temporada 0 e alguns pilotos como episódio 0. */
const shortInt = (raw: string | null): number | null => {
  if (raw === null || !/^(?:0|[1-9]\d{0,3})$/.test(raw)) return null;
  return Number(raw);
};

/** Devolve a entrada pronta para o `.ics` ou a mensagem de erro (400). */
export const parseCalendarEventQuery = (params: URLSearchParams): CalendarEntry | string => {
  const kind = params.get('kind');
  if (kind !== 'episode' && kind !== 'movie') return 'kind deve ser episode ou movie';

  const source = params.get('source') as TitleSource | null;
  if (!source || !TITLE_SOURCES.includes(source)) return 'source inválido';

  const sourceId = requiredText(params, 'sourceId', 128);
  if (!sourceId) return 'sourceId inválido';

  const mediaType = params.get('mediaType') as MediaType | null;
  if (mediaType !== 'movie' && mediaType !== 'tv') return 'mediaType inválido';

  const titleName = requiredText(params, 'title', 200);
  if (!titleName) return 'title inválido';

  const date = params.get('date');
  if (!date || !isIsoDay(date)) return 'date inválido';

  let seasonNumber: number | null = null;
  let episodeNumber: number | null = null;
  let episodeName: string | null = null;
  if (kind === 'episode') {
    seasonNumber = shortInt(params.get('season'));
    episodeNumber = shortInt(params.get('episode'));
    if (seasonNumber === null || episodeNumber === null) return 'season e episode inválidos';
    const rawName = params.get('episodeName');
    if (rawName !== null && rawName.trim() !== '') {
      episodeName = requiredText(params, 'episodeName', 300);
      if (!episodeName) return 'episodeName inválido';
    }
  }

  return {
    kind,
    titleId: `${source}:${sourceId}`,
    titleSource: source,
    titleSourceId: sourceId,
    titleName,
    mediaType,
    posterPath: null,
    date,
    seasonNumber,
    episodeNumber,
    episodeName,
  };
};
