import { describe, expect, test } from 'bun:test';
import { isAdultTitle } from '../../src/server/lib/adult-filter.ts';

describe('filtro de conteúdo adulto dos acervos', () => {
  // Títulos reais que apareciam no Domínio público e no Início.
  test.each(['Sex Madness', 'Dr. Sex.', 'Diary of a Nudist', 'The Child Molester (1964)', 'The Naked Witch', 'NUDE on the moon', 'Erótica'])(
    'esconde "%s"',
    (title) => expect(isAdultTitle(title)).toBe(true),
  );

  // Palavra inteira: "Sussex", "Essex" e "Nakedness" de outra palavra não podem cair no filtro.
  test.each(['His Girl Friday', 'Sussex Downs', 'Essex Boys', 'Reefer Madness', 'Sexta-feira 13', 'Nosferatu'])(
    'mantém "%s"',
    (title) => expect(isAdultTitle(title)).toBe(false),
  );
});
