/** Regras das legendas do player, sem DOM: de onde vêm, qual é a escolha e o que a tecla "c" faz. */

/** Faixa de legenda publicada pelo addon do stream: já resolvida em `load()` (o JS não baixa nada antes de escolher). */
export interface AddonCaptionTrack {
  id: string;
  label: string;
  detail: string;
  /** Código do idioma (`pt-BR`, `en`…), para a preferência do usuário casar. */
  lang: string | null;
  load(): Promise<string>;
}

/** Onde o item pode buscar legenda. Sem isto o menu só oferece o arquivo escolhido pelo usuário. */
export interface CaptionContext {
  /** Título para busca textual (só a fonte que aceita texto livre usa). */
  query?: string;
  /** Id da TMDB: a busca por addon converte para IMDb. */
  tmdbId?: number;
  /**
   * Id do IMDb (`tt…`), quando a página já sabe (séries da TVmaze, addons). As fontes de legenda só respondem por ele,
   * e sem chave da TMDB o servidor não consegue traduzir o `tmdbId`: mandar o id pronto é o que faz a busca achar algo.
   */
  imdbId?: string;
  mediaType?: 'movie' | 'tv';
  season?: number | null;
  episode?: number | null;
  /** Item do Internet Archive: a legenda que o próprio arquivo hospeda. */
  archiveId?: string;
  /** Arquivo que está tocando, quando o stream informa: ajuda o addon e o ranking a achar o release certo. */
  filename?: string;
  videoSize?: number;
  /** Só oferece a legenda do arquivo quando o detalhe do item diz que ela existe. */
  archiveHasSubtitle?: boolean;
  /** Legendas que o próprio addon publica para o stream aberto (vêm antes das da busca). */
  addonTracks?: AddonCaptionTrack[];
}

export const OFF = 'off';
export const ARCHIVE_OPTION = 'archive';
export const LOCAL_OPTION = 'local';
/** Opção de legenda de busca: uma por idioma, a primeira da lista (já ordenada pela preferência do servidor). */
export const languageOption = (code: string): string => `lang:${code}`;

export const canSearch = (ctx: CaptionContext | null): boolean => Boolean(ctx && (ctx.query || ctx.tmdbId || ctx.imdbId));

/** Uma legenda por idioma: a busca traz várias versões (releases) do mesmo idioma, e o menu lista idioma. */
export const firstPerLanguage = <T extends { languageCode: string }>(results: T[]): T[] => {
  const seen = new Set<string>();
  return results.filter((r) => {
    if (seen.has(r.languageCode)) return false;
    seen.add(r.languageCode);
    return true;
  });
};

export interface ToggleState {
  /** Id da opção em exibição, ou `off`. */
  current: string;
  /** Última escolha do usuário nesta sessão (volta com a tecla "c"). */
  last: string | null;
  /** Opções disponíveis agora. */
  available: string[];
}

export type ToggleDecision = { kind: 'off' } | { kind: 'select'; id: string } | { kind: 'none' };

/**
 * Tecla "c": com legenda na tela, desliga; sem, volta à última escolhida, ou à primeira disponível.
 * Sem nenhuma opção, não decide nada (quem chama pode buscar antes).
 */
export const toggleDecision = (state: ToggleState): ToggleDecision => {
  if (state.current !== OFF) return { kind: 'off' };
  if (state.last !== null && state.available.includes(state.last)) return { kind: 'select', id: state.last };
  const first = state.available[0];
  return first ? { kind: 'select', id: first } : { kind: 'none' };
};

const baseOf = (code: string): string => code.toLowerCase().split('-')[0] ?? '';

/**
 * Legenda no idioma preferido. Primeiro o código exato (`pt-BR`); sem ele, a mesma língua de outra região
 * (`pt`, `pt-PT`), porque legenda de Portugal ainda é melhor que nenhuma. Null quando a língua não veio.
 */
export const preferredOption = (
  available: { id: string; code: string | null }[],
  language: string | null,
): string | null => {
  if (!language) return null;
  const exact = available.find((o) => o.code === language);
  if (exact) return exact.id;
  return available.find((o) => o.code && baseOf(o.code) === baseOf(language))?.id ?? null;
};
