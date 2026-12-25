/**
 * Tags livres de um título ("terror", "com a família", "2024"). Mesma regra no servidor (validação) e no
 * cliente (campo): minúsculas, espaços colapsados, sem repetir, com teto de tamanho e de quantidade.
 */
export const TAG_MAX_LEN = 32;
export const TAGS_PER_TITLE_MAX = 20;

export const normalizeTag = (raw: string): string => raw.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');

/** Lista limpa: ignora vazias e longas demais, sem repetir, na ordem de entrada. */
export const normalizeTags = (raw: readonly unknown[]): string[] => {
  const out: string[] = [];
  for (const v of raw) {
    if (typeof v !== 'string') continue;
    const tag = normalizeTag(v);
    if (!tag || tag.length > TAG_MAX_LEN || out.includes(tag)) continue;
    out.push(tag);
    if (out.length === TAGS_PER_TITLE_MAX) break;
  }
  return out;
};

/** Texto do campo ("terror, família") para a lista. */
export const parseTagInput = (text: string): string[] => normalizeTags(text.split(','));

/** Coluna JSON do banco para lista; lixo vira lista vazia. */
export const parseStoredTags = (json: string | null): string[] => {
  if (!json) return [];
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? normalizeTags(v) : [];
  } catch {
    return [];
  }
};
