/**
 * Filtro de conteúdo adulto dos acervos abertos (Internet Archive, Wikimedia Commons), como o AdultFilter do
 * stream-goat. Os acervos não marcam classificação, então o título é o sinal: termos explícitos, palavra inteira,
 * sem acento e sem diferenciar maiúsculas. Erra para o lado de esconder.
 */
const ADULT_TERMS = [
  'sex',
  'sexy',
  'sexual',
  'nude',
  'nudes',
  'nudist',
  'nudists',
  'nudity',
  'naked',
  'erotic',
  'erotica',
  'porn',
  'porno',
  'pornography',
  'xxx',
  'stag film',
  'striptease',
  'stripper',
  'molester',
  'fetish',
  'bondage',
  'hentai',
  'burlesque',
];

const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();

const ADULT_RE = new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${ADULT_TERMS.join('|')})(?=$|[^\\p{L}\\p{N}])`, 'u');

export const isAdultTitle = (title: string): boolean => ADULT_RE.test(fold(title));
