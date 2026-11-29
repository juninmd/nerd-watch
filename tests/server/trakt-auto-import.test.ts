import { describe, expect, test } from 'bun:test';
import type { Database } from 'bun:sqlite';
import { autoImportHours } from '../../src/server/config/config.ts';
import { runTraktAutoImport } from '../../src/server/providers/trakt/auto-import.ts';

const db = async () => ({}) as Database;

describe('reimportação automática do Trakt', () => {
  test('só liga com um número de horas válido', () => {
    expect(autoImportHours(undefined)).toBe(0);
    expect(autoImportHours('0')).toBe(0);
    expect(autoImportHours('abc')).toBe(0);
    expect(autoImportHours('1.5')).toBe(0);
    expect(autoImportHours('999')).toBe(0);
    expect(autoImportHours(' 24 ')).toBe(24);
  });

  test('registra o resultado de uma rodada', async () => {
    const lines: string[] = [];
    await runTraktAutoImport({ db, run: async () => ({ imported: 2 }) as never, log: (l) => lines.push(l) });
    expect(lines[0]).toContain('"imported":2');
  });

  // Falha não pode derrubar o servidor nem vazar a mensagem do upstream (pode conter token).
  test('falha vira uma linha só com o nome do erro', async () => {
    const lines: string[] = [];
    const boom = new TypeError('Bearer abc123 inválido');
    await runTraktAutoImport({ db, run: async () => Promise.reject(boom), log: (l) => lines.push(l) });
    expect(lines).toEqual(['[trakt] reimportação automática falhou (TypeError)']);
  });
});
