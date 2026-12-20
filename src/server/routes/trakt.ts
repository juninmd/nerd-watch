import { Hono } from 'hono';
import { getDb } from '../db/database.ts';
import { guardInput, readJsonObject } from '../http/json-body.ts';
import { exportWatched, PartialExportError } from '../providers/trakt/export.ts';
import { importWatched } from '../providers/trakt/import.ts';
import { sourceErrorBody } from '../providers/sources/service.ts';
import { currentProfile, DEFAULT_PROFILE } from '../profiles/context.ts';

export const traktRoutes = new Hono();

/**
 * A conta Trakt é uma só e a importação automática grava no perfil principal. Importar ou exportar de outro perfil
 * misturaria a lista de uma pessoa com a de outra, então só o principal mexe com o Trakt.
 */
export const TRAKT_MAIN_ONLY = 'a conexão com o Trakt é do perfil principal: troque para ele para importar ou exportar';
traktRoutes.use('*', async (c, next) => {
  if (currentProfile() !== DEFAULT_PROFILE) return c.json({ error: TRAKT_MAIN_ONLY }, 403);
  await next();
});

/** Importa (Trakt -> app). Seguro: só escreve na lista local, é o botão principal. */
traktRoutes.post('/import', async (c) => {
  try {
    return c.json(await importWatched(await getDb()));
  } catch (err) {
    const { status, error } = sourceErrorBody(err);
    return c.json({ error }, status);
  }
});

/** Exporta (app -> Trakt). Escreve na conta externa: só com `{ "confirm": true }`, enviado por ação explícita. */
traktRoutes.post('/export', (c) =>
  guardInput(c, async () => {
    const body = await readJsonObject(c);
    if (body.confirm !== true) return c.json({ error: 'confirmação ausente: a exportação escreve na sua conta Trakt' }, 400);
    try {
      return c.json(await exportWatched(await getDb()));
    } catch (err) {
      const { status, error } = sourceErrorBody(err);
      if (err instanceof PartialExportError) return c.json({ error, partial: err.counts }, status);
      return c.json({ error }, status);
    }
  }),
);
