import { describe, expect, test } from 'bun:test';
import { openDb } from '../../src/server/db/database.ts';
import { ensureTitlesFts } from '../../src/server/db/titles-fts.ts';
import { parseTitleQuery, searchTitleIds } from '../../src/server/repo/title-search.ts';
import { upsertTitle } from '../../src/server/repo/titles.ts';

const seed = () => {
  const db = openDb(':memory:');
  const farol = upsertTitle(db, { source: 'manual', sourceId: '1', mediaType: 'tv', title: 'O Último Farol', overview: 'Numa vila costeira, um segredo antigo.', releaseDate: '2024-07-06' });
  const codice = upsertTitle(db, { source: 'manual', sourceId: '2', mediaType: 'movie', title: 'Códice Perdido', originalTitle: 'The Lost Codex', releaseDate: '2026-06-06' });
  const sinfonia = upsertTitle(db, { source: 'manual', sourceId: '3', mediaType: 'movie', title: 'Sinfonia da Meia-Noite', overview: 'Um maestro rege a última ópera.', releaseDate: '2024-01-02' });
  db.run(`UPDATE titles SET genres = ? WHERE id = ?`, ['["Mistério","Drama"]', farol.id]);
  db.run(`UPDATE titles SET genres = ? WHERE id = ?`, ['["Aventura","Mistério"]', codice.id]);
  return { db, farol, codice, sinfonia };
};

describe('parseTitleQuery', () => {
  test('cada palavra vira prefixo entre aspas; operadores e aspas não viram sintaxe', () => {
    expect(parseTitleQuery('mister farol')).toEqual({ match: '"mister"* "farol"*', year: null });
    expect(parseTitleQuery('a") OR * NEAR(')).toEqual({ match: '"a"* "OR"* "NEAR"*', year: null });
  });

  test('ano isolado vira filtro de data', () => {
    expect(parseTitleQuery('drama 2024')).toEqual({ match: '"drama"*', year: '2024' });
    expect(parseTitleQuery('2024')).toEqual({ match: '', year: '2024' });
    expect(parseTitleQuery('1234')).toEqual({ match: '"1234"*', year: null });
  });
});

describe('searchTitleIds', () => {
  test('acha por gênero e sinopse, sem acento e sem caixa', () => {
    const { db, farol, codice, sinfonia } = seed();
    expect(new Set(searchTitleIds(db, 'misterio'))).toEqual(new Set([farol.id, codice.id]));
    expect(searchTitleIds(db, 'MAESTRO')).toEqual([sinfonia.id]);
    expect(searchTitleIds(db, 'opera')).toEqual([sinfonia.id]);
  });

  test('acha pelo nome original e por prefixo', () => {
    const { db, codice } = seed();
    expect(searchTitleIds(db, 'lost cod')).toEqual([codice.id]);
  });

  test('o nome pesa mais que a sinopse', () => {
    const { db, farol, sinfonia } = seed();
    db.run(`UPDATE titles SET overview = 'Um farol aparece no fim.' WHERE id = ?`, [sinfonia.id]);
    expect(searchTitleIds(db, 'farol')).toEqual([farol.id, sinfonia.id]);
  });

  test('ano filtra a data de lançamento; só o ano lista os títulos daquele ano', () => {
    const { db, farol, sinfonia } = seed();
    expect(searchTitleIds(db, 'drama 2024')).toEqual([farol.id]);
    expect(searchTitleIds(db, 'drama 2026')).toEqual([]);
    expect(searchTitleIds(db, '2024')).toEqual([farol.id, sinfonia.id]);
  });

  test('busca vazia ou só com pontuação não devolve nada; limite é respeitado', () => {
    const { db } = seed();
    expect(searchTitleIds(db, '  ')).toEqual([]);
    expect(searchTitleIds(db, '!!!')).toEqual([]);
    expect(searchTitleIds(db, 'o', 1)).toHaveLength(1);
  });

  test('o índice acompanha edição e remoção de títulos', () => {
    const { db, sinfonia } = seed();
    db.run(`UPDATE titles SET title = 'Noturno' WHERE id = ?`, [sinfonia.id]);
    expect(searchTitleIds(db, 'noturno')).toEqual([sinfonia.id]);
    expect(searchTitleIds(db, 'sinfonia')).toEqual([]);
    db.run(`DELETE FROM titles WHERE id = ?`, [sinfonia.id]);
    expect(searchTitleIds(db, 'noturno')).toEqual([]);
  });

  test('reconstruir o índice (migração que recria titles) não perde nem duplica nada', () => {
    const { db, farol, codice } = seed();
    ensureTitlesFts(db);
    ensureTitlesFts(db);
    expect(new Set(searchTitleIds(db, 'misterio'))).toEqual(new Set([farol.id, codice.id]));
  });
});
