import { TELEGRAM_CHANNEL_MODES } from '../types.ts';

/**
 * Regras por linha das tabelas do backup que antes só eram conferidas como "objeto". O SQLite aceita texto onde
 * deveria haver número e strings de qualquer tamanho; o que entra aqui depois vira tela, URL de imagem ou referência
 * de arquivo. Cada problema sai como `tabela[índice].campo: motivo`, sem ecoar o valor.
 */
type Rule = (v: unknown) => boolean;

const ID_MAX = 200;
const TEXT_MAX = 20_000;
const SHORT_MAX = 8_000;

const optional = (rule: Rule): Rule => (v) => v === undefined || v === null || rule(v);
const text = (max: number): Rule => (v) => typeof v === 'string' && v.length > 0 && v.length <= max;
const anyText = (max: number): Rule => (v) => typeof v === 'string' && v.length <= max;
const oneOf = (values: readonly string[]): Rule => (v) => typeof v === 'string' && values.includes(v);
const intIn = (min: number, max: number): Rule => (v) => Number.isSafeInteger(v) && (v as number) >= min && (v as number) <= max;
const numberIn = (min: number, max: number): Rule => (v) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
/** `created_at` que o próprio app grava: ISO com ou sem hora. Datas que vêm das fontes (lançamento, exibição) só têm teto de tamanho. */
const isoDate: Rule = (v) => typeof v === 'string' && v.length <= 40 && /^\d{4}(-\d{2}(-\d{2}([T ][\d:.]+(Z|[+-]\d{2}:?\d{2})?)?)?)?$/.test(v);

const id = text(ID_MAX);

export const BACKUP_ROW_RULES: Readonly<Record<string, Readonly<Record<string, Rule>>>> = {
  titles: {
    id,
    source: oneOf(['tmdb', 'archive', 'telegram', 'tvmaze', 'anilist', 'manual']),
    source_id: id,
    media_type: oneOf(['movie', 'tv']),
    title: text(SHORT_MAX),
    original_title: optional(anyText(SHORT_MAX)),
    overview: optional(anyText(TEXT_MAX)),
    poster_path: optional(anyText(SHORT_MAX)),
    backdrop_path: optional(anyText(SHORT_MAX)),
    release_date: optional(anyText(40)),
    vote_average: optional(numberIn(0, 10)),
    created_at: isoDate,
    genres: optional(anyText(SHORT_MAX)),
    runtime_minutes: optional(intIn(0, 100_000)),
  },
  seasons: {
    id,
    title_id: id,
    season_number: intIn(0, 9_999),
    name: anyText(SHORT_MAX),
    overview: optional(anyText(TEXT_MAX)),
    air_date: optional(anyText(40)),
    poster_path: optional(anyText(SHORT_MAX)),
  },
  episodes: {
    id,
    season_id: id,
    episode_number: intIn(0, 99_999),
    name: anyText(SHORT_MAX),
    overview: optional(anyText(TEXT_MAX)),
    air_date: optional(anyText(40)),
    runtime: optional(intIn(0, 100_000)),
    still_path: optional(anyText(SHORT_MAX)),
  },
  telegramChannels: {
    id,
    mode: oneOf(TELEGRAM_CHANNEL_MODES),
    handle: text(SHORT_MAX),
    cursor: optional(anyText(ID_MAX)),
    created_at: isoDate,
  },
  telegramItems: {
    id,
    channel_id: id,
    message_id: text(ID_MAX),
    caption: optional(anyText(TEXT_MAX)),
    duration_seconds: optional(intIn(0, 10_000_000)),
    thumbnail_url: optional(anyText(SHORT_MAX)),
    posted_at: optional(anyText(40)),
    file_ref: optional(anyText(SHORT_MAX)),
    width: optional(intIn(0, 100_000)),
    height: optional(intIn(0, 100_000)),
    supports_streaming: optional(intIn(0, 1)),
    file_name: optional(anyText(SHORT_MAX)),
  },
};

/** Tabelas grandes demais viram uma transação de minutos; bem acima de qualquer biblioteca real. */
export const BACKUP_MAX_ROWS = 200_000;

export const rowProblems = (table: string, rows: readonly Record<string, unknown>[]): string[] => {
  const rules = BACKUP_ROW_RULES[table];
  if (!rules) return [];
  if (rows.length > BACKUP_MAX_ROWS) return [`${table}: mais de ${BACKUP_MAX_ROWS} linhas`];
  return rows.flatMap((row, index) =>
    Object.entries(rules).flatMap(([field, ok]) => (ok(row[field]) ? [] : [`${table}[${index}].${field}: valor inválido`])),
  );
};
