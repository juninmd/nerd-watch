import { Hono } from 'hono';
import { getDb } from '../db/database.ts';
import { loadStatsInputs, loadTopTitles } from '../repo/stats.ts';
import { isStatsError, parseStatsParams } from '../stats/params.ts';
import { buildSummary } from '../stats/summary.ts';
import { todayLocal } from '../stats/time.ts';
import { posterUrl } from './library.ts';

export const statsRoutes = new Hono();

/**
 * Estatísticas de um ano (`year`), no fuso do navegador (`tz`, IANA) e com o ritmo da fila (`hpd`, horas por dia).
 * Só agregados: nenhuma anotação ou título sai daqui além do que a tela já mostra. O `topTitles` alimenta o Top 10
 * do Início, com a contagem de eventos e a mesma URL de pôster que a biblioteca usa.
 */
statsRoutes.get('/', async (c) => {
  const now = new Date();
  const params = parseStatsParams({ year: c.req.query('year'), tz: c.req.query('tz'), hpd: c.req.query('hpd') }, now);
  if (isStatsError(params)) return c.json(params, 400);

  const db = await getDb();
  const inputs = loadStatsInputs(db, params.year);
  const topTitles = loadTopTitles(db, params.year).map((row) => ({
    titleId: row.title_id,
    title: row.title,
    source: row.source,
    sourceId: row.source_id,
    mediaType: row.media_type,
    posterUrl: posterUrl(row.source, row.poster_path),
    count: row.hits,
  }));
  return c.json({
    ...buildSummary({
      year: params.year,
      timeZone: params.timeZone,
      today: todayLocal(now, params.timeZone),
      hoursPerDay: params.hoursPerDay,
      ...inputs,
    }),
    topTitles,
  });
});
