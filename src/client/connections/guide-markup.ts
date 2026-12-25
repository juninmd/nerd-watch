/**
 * Lê o subconjunto de HTML do passo a passo das fontes (a.href, strong, em, code) e devolve uma árvore.
 * Função pura: quem desenha é o React, que escapa todo texto. Tag fora da lista vira texto literal.
 */

export type GuideNode = { kind: 'text'; text: string } | { kind: 'el'; tag: GuideTag; href?: string; children: GuideNode[] };

export type GuideTag = 'a' | 'strong' | 'em' | 'code';

const TAGS = new Set<GuideTag>(['a', 'strong', 'em', 'code']);
const TOKEN = /<(\/?)([a-zA-Z]+)((?:\s[^<>]*)?)>/g;

/** Só links http(s) viram âncora: `javascript:` e similares ficam de fora. */
const safeHref = (attrs: string): string | undefined => {
  const url = /\shref\s*=\s*"([^"]*)"/.exec(attrs)?.[1];
  return url && /^https?:\/\//i.test(url) ? url : undefined;
};

export function parseGuideMarkup(source: string): GuideNode[] {
  const root: GuideNode[] = [];
  const stack: { tag: GuideTag; href?: string; children: GuideNode[] }[] = [];
  const current = () => stack.at(-1)?.children ?? root;
  let last = 0;

  const pushText = (text: string) => {
    if (!text) return;
    const siblings = current();
    const prev = siblings[siblings.length - 1];
    if (prev?.kind === 'text') prev.text += text;
    else siblings.push({ kind: 'text', text });
  };

  for (const m of source.matchAll(TOKEN)) {
    const raw = m[0];
    const closing = m[1] ?? "";
    const tag = (m[2] ?? "").toLowerCase() as GuideTag;
    const attrs = m[3] ?? "";
    if (!TAGS.has(tag)) continue;
    pushText(source.slice(last, m.index));
    last = m.index + raw.length;

    if (!closing) {
      stack.push({ tag, href: tag === 'a' ? safeHref(attrs) : undefined, children: [] });
      continue;
    }
    // Fechamento sem abertura correspondente é ignorado; abertura sem fechamento é fechada no fim.
    const idx = stack.map((s) => s.tag).lastIndexOf(tag);
    if (idx === -1) continue;
    while (stack.length > idx) {
      const open = stack.pop();
      if (!open) break;
      const node: GuideNode = { kind: 'el', tag: open.tag, href: open.href, children: open.children };
      current().push(node);
    }
  }
  pushText(source.slice(last));
  while (stack.length) {
    const open = stack.pop();
    if (open) current().push({ kind: 'el', tag: open.tag, href: open.href, children: open.children });
  }
  return root;
}
