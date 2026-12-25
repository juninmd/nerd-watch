import type { ReactNode } from 'react';
import { type GuideNode, parseGuideMarkup } from './guide-markup.ts';

/** Desenha o passo a passo como nós React: todo texto é escapado pelo React, sem HTML injetado. */
export function renderGuideStep(step: string): ReactNode {
  return renderNodes(parseGuideMarkup(step), 'g');
}

function renderNodes(nodes: GuideNode[], key: string): ReactNode[] {
  return nodes.map((node, i) => {
    const k = `${key}.${i}`;
    if (node.kind === 'text') return node.text;
    const children = renderNodes(node.children, k);
    if (node.tag === 'a') {
      // Link sem href seguro (ex.: javascript:) vira só o texto.
      if (!node.href) return <span key={k}>{children}</span>;
      return (
        <a key={k} href={node.href} target="_blank" rel="noopener noreferrer">
          {children}
        </a>
      );
    }
    if (node.tag === 'strong') return <strong key={k}>{children}</strong>;
    if (node.tag === 'em') return <em key={k}>{children}</em>;
    return <code key={k}>{children}</code>;
  });
}
