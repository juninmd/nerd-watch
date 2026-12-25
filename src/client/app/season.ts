/** Datas comemorativas do Brasil: cada uma ganha um emoji, uma saudação e chuva de confete. Lógica pura, testável sem DOM. */
export interface Season {
  id: string;
  emoji: string;
  label: string;
  greeting: string;
  /** Emojis que caem pela tela. */
  fall: readonly string[];
  /** Cor do brilho no topo (`--nw-season-tint`). */
  tint: string;
}

interface Rule extends Season {
  /** Início e fim (inclusive) em AAAAMMDD para o ano pedido. */
  span: (year: number) => readonly [number, number];
}

const ymd = (y: number, m: number, d: number): number => y * 10000 + m * 100 + d;
const shift = (date: Date, days: number): Date => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const key = (d: Date): number => ymd(d.getFullYear(), d.getMonth() + 1, d.getDate());

/** Domingo de Páscoa (algoritmo gregoriano anônimo). */
export const easter = (year: number): Date => {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
};

/** Segundo domingo do mês (Dias das Mães e dos Pais). */
const secondSunday = (year: number, month: number): Date => {
  const first = new Date(year, month - 1, 1);
  return new Date(year, month - 1, 1 + ((7 - first.getDay()) % 7) + 7);
};

const fixed = (m1: number, d1: number, m2 = m1, d2 = d1) => (y: number) => [ymd(y, m1, d1), ymd(y, m2, d2)] as const;

// Datas mais específicas vêm antes das janelas longas (Natal, Festa Junina): a primeira que casa vence.
const RULES: readonly Rule[] = [
  { id: 'ano-novo', emoji: '🎆', label: 'Ano Novo', greeting: 'Feliz Ano Novo! Que 2027 tenha muita maratona boa.', fall: ['🎆', '✨', '🥂'], tint: '#ffd27a', span: fixed(12, 27, 12, 31) },
  { id: 'ano-novo-virada', emoji: '🎆', label: 'Ano Novo', greeting: 'Feliz Ano Novo! Que este ano tenha muita maratona boa.', fall: ['🎆', '✨', '🥂'], tint: '#ffd27a', span: fixed(1, 1, 1, 2) },
  { id: 'carnaval', emoji: '🎭', label: 'Carnaval', greeting: 'É Carnaval! Bom feriado e boas sessões.', fall: ['🎭', '🎊', '🥁'], tint: '#ff4fa3', span: (y) => [key(shift(easter(y), -51)), key(shift(easter(y), -47))] },
  { id: 'pascoa', emoji: '🐰', label: 'Páscoa', greeting: 'Feliz Páscoa! Tem chocolate e filme esperando.', fall: ['🐰', '🥚', '🍫'], tint: '#c9a0ff', span: (y) => [key(shift(easter(y), -2)), key(easter(y))] },
  { id: 'tiradentes', emoji: '🇧🇷', label: 'Tiradentes', greeting: 'Feriado de Tiradentes: aproveite o descanso.', fall: ['🇧🇷'], tint: '#3ddc84', span: fixed(4, 21) },
  { id: 'trabalho', emoji: '🛠️', label: 'Dia do Trabalho', greeting: 'Dia do Trabalho: hoje o sofá é obrigação.', fall: ['🛠️'], tint: '#ffd27a', span: fixed(5, 1) },
  { id: 'star-wars', emoji: '⚔️', label: 'Star Wars Day', greeting: 'May the 4th be with you!', fall: ['⭐', '⚔️'], tint: '#7ad7ff', span: fixed(5, 4) },
  { id: 'maes', emoji: '💐', label: 'Dia das Mães', greeting: 'Feliz Dia das Mães! Escolha o filme dela hoje.', fall: ['💐', '🌸'], tint: '#ff8fb8', span: (y) => [key(shift(secondSunday(y, 5), -1)), key(secondSunday(y, 5))] },
  { id: 'nerd', emoji: '🤓', label: 'Dia do Orgulho Nerd', greeting: 'Feliz Dia do Orgulho Nerd! Você está no lugar certo.', fall: ['🤓', '🎮', '🚀'], tint: '#9b8cff', span: fixed(5, 25) },
  { id: 'namorados', emoji: '💘', label: 'Dia dos Namorados', greeting: 'Feliz Dia dos Namorados! Sessão a dois?', fall: ['💘', '💕'], tint: '#ff5c7a', span: fixed(6, 10, 6, 12) },
  { id: 'junina', emoji: '🌽', label: 'Festa Junina', greeting: 'Arraiá do Nerd Watch! Pipoca e quentão liberados.', fall: ['🌽', '🔥', '🎉'], tint: '#ff8a3d', span: fixed(6, 13, 6, 29) },
  { id: 'pais', emoji: '👔', label: 'Dia dos Pais', greeting: 'Feliz Dia dos Pais! Hoje o controle é dele.', fall: ['👔', '🏆'], tint: '#5aa9ff', span: (y) => [key(shift(secondSunday(y, 8), -1)), key(secondSunday(y, 8))] },
  { id: 'independencia', emoji: '🇧🇷', label: 'Independência', greeting: 'Feliz 7 de Setembro!', fall: ['🇧🇷', '💚', '💛'], tint: '#3ddc84', span: fixed(9, 5, 9, 7) },
  { id: 'criancas', emoji: '🧸', label: 'Dia das Crianças', greeting: 'Feliz Dia das Crianças! Hora de desenho animado.', fall: ['🧸', '🎈', '🍭'], tint: '#ffcf4a', span: fixed(10, 10, 10, 12) },
  { id: 'halloween', emoji: '🎃', label: 'Halloween', greeting: 'Boo! Sessão de terror liberada.', fall: ['🎃', '🦇', '👻'], tint: '#ff7a1a', span: fixed(10, 25, 10, 31) },
  { id: 'finados', emoji: '🕯️', label: 'Finados', greeting: 'Dia de Finados: um dia de lembrança.', fall: ['🕯️'], tint: '#b9b2a6', span: fixed(11, 2) },
  { id: 'republica', emoji: '🇧🇷', label: 'Proclamação da República', greeting: 'Feriado da República: bom descanso.', fall: ['🇧🇷'], tint: '#3ddc84', span: fixed(11, 15) },
  { id: 'consciencia-negra', emoji: '✊🏿', label: 'Consciência Negra', greeting: 'Dia da Consciência Negra: que tal um filme de cineastas negros hoje?', fall: ['✊🏿', '🖤', '💛'], tint: '#ffd27a', span: fixed(11, 20) },
  { id: 'natal', emoji: '🎄', label: 'Natal', greeting: 'Feliz Natal! Chocolate quente e maratona natalina.', fall: ['❄️', '🎄', '⭐'], tint: '#ff5a5a', span: fixed(12, 15, 12, 26) },
];

/** A data comemorativa de `date`, ou null num dia comum. */
export const seasonFor = (date: Date): Season | null => {
  const today = key(date);
  const hit = RULES.find((r) => {
    const [from, to] = r.span(date.getFullYear());
    return today >= from && today <= to;
  });
  if (!hit) return null;
  const { span: _span, ...season } = hit;
  return season;
};

export const SEASON_KEY = 'nerd-watch:season';
export const SEASON_SEEN_KEY = 'nerd-watch:season-seen';

export const parseSeasonPref = (raw: string | null | undefined): boolean => raw !== 'off';

/** Uma saudação por data e por ano: "natal:2026". */
export const seenToken = (season: Season, date: Date): string => `${season.id}:${date.getFullYear()}`;
