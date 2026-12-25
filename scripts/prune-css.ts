/**
 * Tira do CSS final as regras de componentes do Sonido que nenhuma tela usa. O pacote traz a folha dos ~250
 * componentes; o app usa uns 50, e o resto só atrasa a primeira pintura (a folha bloqueia o render).
 *
 * O corte é pelo bloco (`sn-button` cobre `sn-button__icon` e `sn-button--primary`), não pela classe inteira: o JS
 * monta modificadores em tempo de execução, então basta o nome do bloco aparecer em qualquer chunk para tudo dele
 * ficar. Só mexe em classe `sn-`; a ordem das regras que sobram não muda, então a cascata também não.
 */

const blockOf = (cls: string): string => cls.replace(/(?:__|--).*$/, '');

/** Blocos `sn-*` citados no texto (chunks de JS e HTML). Prefixo de template (`sn-a-${x}`) entra com o hífen do fim. */
export const usedBlocks = (sources: string[]): Set<string> => {
  const blocks = new Set<string>();
  for (const source of sources) for (const m of source.matchAll(/\bsn-[\w-]*/g)) blocks.add(blockOf(m[0]));
  return blocks;
};

/** Citação terminada em hífen vale para todo bloco com aquele começo; `sn-${x}` puro, então, não deixa cortar nada. */
const isUsed = (block: string, used: Set<string>): boolean =>
  used.has(block) || [...used].some((u) => u.endsWith('-') && block.startsWith(u));

/** Índice logo depois do `end` que fecha o trecho aberto em `from`, pulando strings, comentários e escapes. */
const closing = (css: string, from: number, open: string, end: string): number => {
  let depth = 0;
  for (let i = from; i < css.length; i++) {
    const c = css[i];
    if (c === '\\') i++;
    else if (c === '"' || c === "'") {
      for (i++; i < css.length && css[i] !== c; i++) if (css[i] === '\\') i++;
    } else if (c === '/' && css[i + 1] === '*') {
      const close = css.indexOf('*/', i + 2);
      if (close < 0) break;
      i = close + 1;
    } else if (c === open) depth++;
    else if (c === end && --depth === 0) return i + 1;
  }
  throw new Error(`CSS sem "${end}" depois de "${css.slice(from, from + 60)}"`);
};

/** Posição do próximo `{`, `;` ou fim, fora de strings, comentários e parênteses. */
const preludeEnd = (css: string, from: number): number => {
  for (let i = from; i < css.length; i++) {
    const c = css[i];
    if (c === '{' || c === ';') return i;
    if (c === '\\') i++;
    else if (c === '(') i = closing(css, i, '(', ')') - 1;
    else if (c === '"' || c === "'") i = css.indexOf(c, i + 1);
    else if (c === '/' && css[i + 1] === '*') i = css.indexOf('*/', i + 2) + 1;
  }
  return css.length;
};

const splitSelectors = (list: string): string[] => {
  const out: string[] = [];
  let start = 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c === '\\') i++;
    else if (c === '(') i = closing(list, i, '(', ')') - 1;
    else if (c === '[') i = closing(list, i, '[', ']') - 1;
    else if (c === ',') {
      out.push(list.slice(start, i));
      start = i + 1;
    }
  }
  return [...out, list.slice(start)];
};

/** O que está entre parênteses é alternativa ou negação (`:is(.sn-a, .sn-b)`, `:not(.sn-c)`): não condena o seletor. */
const isDead = (selector: string, used: Set<string>): boolean => {
  let flat = '';
  for (let i = 0; i < selector.length; i++) {
    if (selector[i] === '\\') i++;
    else if (selector[i] === '(') i = closing(selector, i, '(', ')') - 1;
    else flat += selector[i];
  }
  return [...flat.matchAll(/\.(sn-[\w-]+)/g)].some((m) => !isUsed(blockOf(m[1] ?? ''), used));
};

/** Regras que só agrupam outras regras: entram na recursão e somem se ficarem vazias. */
const GROUPS = /^@(?:media|supports|container|layer|starting-style|scope)\b/;

export const pruneSonidoCss = (css: string, used: Set<string>): string => {
  let out = '';
  let i = 0;
  while (i < css.length) {
    const end = preludeEnd(css, i);
    if (end >= css.length || css[end] === ';') {
      out += css.slice(i, end + 1);
      i = end + 1;
      continue;
    }
    const prelude = css.slice(i, end);
    const after = closing(css, end, '{', '}');
    const name = prelude.trim();
    if (GROUPS.test(name)) {
      const inner = pruneSonidoCss(css.slice(end + 1, after - 1), used);
      if (inner.trim()) out += `${prelude}{${inner}}`;
    } else if (name.startsWith('@')) {
      out += css.slice(i, after);
    } else {
      const alive = splitSelectors(prelude).filter((s) => !isDead(s, used));
      if (alive.length) out += `${alive.join(',')}${css.slice(end, after)}`;
    }
    i = after;
  }
  return out;
};
