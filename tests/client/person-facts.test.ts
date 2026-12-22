import { describe, expect, test } from 'bun:test';
import { ageLabel, groupCredits, personFacts } from '../../src/client/catalog/person-facts.ts';

describe('person-facts', () => {
  test('idade hoje e ao falecer', () => {
    const today = new Date('2026-11-20T12:00:00');
    expect(ageLabel({ birthday: '1969-01-27', deathday: null }, today)).toBe('57 anos');
    expect(ageLabel({ birthday: '1927-06-08', deathday: '2020-05-11' }, today)).toBe('92 anos ao falecer');
    expect(ageLabel({ birthday: null, deathday: null }, today)).toBeNull();
    expect(personFacts({ id: 1, name: 'A', imageUrl: null, country: 'United States', birthday: null, deathday: null, gender: null })).toEqual(['United States']);
    // A TVmaze manda "Male"/"Female": a tela mostra em português e não exibe valor que não conhece.
    expect(personFacts({ id: 1, name: 'A', imageUrl: null, country: null, birthday: null, deathday: null, gender: 'Male' })).toEqual(['masculino']);
    expect(personFacts({ id: 1, name: 'A', imageUrl: null, country: null, birthday: null, deathday: null, gender: 'Other' })).toEqual([]);
  });

  test('créditos agrupam papéis por série e tiram a série aberta', () => {
    const credits = [
      { showId: 1, showName: 'King', role: 'Doug', voice: false },
      { showId: 2, showName: 'Penguins', role: 'Marlene', voice: true },
      { showId: 2, showName: 'Penguins', role: 'Marlene', voice: true },
      { showId: 3, showName: 'Kevin', role: null, voice: false },
    ];
    expect(groupCredits(credits, 1)).toEqual([
      { showId: 2, name: 'Penguins', roles: ['Marlene (voz)'] },
      { showId: 3, name: 'Kevin', roles: [] },
    ]);
  });
});
