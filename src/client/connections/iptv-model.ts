import type { IptvCategoryDto, IptvLogin, IptvProbeDto } from '../api/iptv.ts';

/** Mesmo teto do servidor (`MAX_CHANNELS`): acima disso o canal cortaria itens sem avisar. */
export const IPTV_MAX_ITEMS = 3000;

export type IptvKind = 'live' | 'vod';
export type Selection = Record<IptvKind, Set<string>>;

export const selectedCount = (categories: IptvCategoryDto[], picked: ReadonlySet<string>): number =>
  categories.reduce((sum, c) => sum + (picked.has(c.id) ? c.count : 0), 0);

/** Ao vivo vem marcado (é o que se quer ao entrar) se couber no teto; filmes ficam para quem pedir. */
export const defaultSelection = (probe: IptvProbeDto): Selection => ({
  live: probe.live.total <= IPTV_MAX_ITEMS ? new Set(probe.live.categories.map((c) => c.id)) : new Set(),
  vod: new Set(),
});

export const toggleCategory = (picked: ReadonlySet<string>, id: string): Set<string> => {
  const next = new Set(picked);
  if (!next.delete(id)) next.add(id);
  return next;
};

/** Pedidos de canal (um por tipo). Todas as categorias marcadas = sem filtro, para o canal pegar as que o servidor criar depois. */
export const addInputs = (login: IptvLogin, probe: IptvProbeDto, picked: Selection): string[] =>
  (['live', 'vod'] as const).flatMap((kind) => {
    const categories = probe[kind].categories;
    const chosen = categories.filter((c) => picked[kind].has(c.id));
    if (chosen.length === 0) return [];
    const all = chosen.length === categories.length;
    return [JSON.stringify({ ...login, kind, categories: all ? undefined : chosen.map((c) => c.id) })];
  });

export const overLimit = (probe: IptvProbeDto, picked: Selection): IptvKind[] =>
  (['live', 'vod'] as const).filter((kind) => selectedCount(probe[kind].categories, picked[kind]) > IPTV_MAX_ITEMS);

const DAY_MS = 86_400_000;

/** "válido até 01/01/2030 (1.200 dias)" ou "expira em 3 dias"; sem data, "sem data de expiração". */
export const validityLabel = (expiresAt: string | null, now = Date.now()): string => {
  if (!expiresAt) return 'sem data de expiração';
  const at = Date.parse(expiresAt);
  if (!Number.isFinite(at)) return 'sem data de expiração';
  const days = Math.ceil((at - now) / DAY_MS);
  const date = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(at);
  if (days < 0) return `expirou em ${date}`;
  if (days <= 7) return `expira em ${days} ${days === 1 ? 'dia' : 'dias'} (${date})`;
  return `válido até ${date}`;
};

export const connectionsLabel = (max: number | null, active: number | null): string | null =>
  max === null ? null : `${max} ${max === 1 ? 'tela' : 'telas'} ao mesmo tempo${active ? ` (${active} em uso)` : ''}`;
