import { describe, expect, test } from 'bun:test';
import { createElement, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { renderGuideStep } from '../../src/client/connections/guide-render.tsx';
import { type GuideNode, parseGuideMarkup } from '../../src/client/connections/guide-markup.ts';

const text = (t: string): GuideNode => ({ kind: 'text', text: t });

describe('parseGuideMarkup', () => {
  test('plain text stays one text node', () => {
    expect(parseGuideMarkup('Copie o App key.')).toEqual([text('Copie o App key.')]);
  });

  test('keeps strong, em and code nesting in order', () => {
    expect(parseGuideMarkup('Nome: <strong>nerd-watch</strong>. Use <code>x</code> em <em>y</em>.')).toEqual([
      text('Nome: '),
      { kind: 'el', tag: 'strong', children: [text('nerd-watch')] },
      text('. Use '),
      { kind: 'el', tag: 'code', children: [text('x')] },
      text(' em '),
      { kind: 'el', tag: 'em', children: [text('y')] },
      text('.'),
    ]);
  });

  test('anchor keeps an https href', () => {
    expect(parseGuideMarkup('Entre em <a href="https://trakt.tv/oauth/applications" target="_blank" rel="noopener noreferrer">trakt.tv</a>.')).toEqual([
      text('Entre em '),
      { kind: 'el', tag: 'a', href: 'https://trakt.tv/oauth/applications', children: [text('trakt.tv')] },
      text('.'),
    ]);
  });

  test('anchor with javascript: href drops the href, keeps the text', () => {
    const [node] = parseGuideMarkup('<a href="javascript:alert(1)">clique</a>');
    expect(node).toEqual({ kind: 'el', tag: 'a', href: undefined, children: [text('clique')] });
  });

  test('unknown tags and script markup stay as literal text, never elements', () => {
    expect(parseGuideMarkup('<img src=x onerror=alert(1)> e <script>x()</script>')).toEqual([
      text('<img src=x onerror=alert(1)> e <script>x()</script>'),
    ]);
  });

  test('unclosed tag is closed at the end; stray closing tag is ignored', () => {
    expect(parseGuideMarkup('a <strong>negrito</em> fim')).toEqual([
      text('a '),
      { kind: 'el', tag: 'strong', children: [text('negrito fim')] },
    ]);
  });

  test('empty string yields no nodes', () => {
    expect(parseGuideMarkup('')).toEqual([]);
  });
});

describe('renderGuideStep', () => {
  test('renders links, code and emphasis as elements and escapes injected markup', () => {
    const step = 'Use <code>{{x}}</code> em <a href="https://a.example">link</a> <img src=x onerror="alert(1)"> <a href="javascript:0">j</a>';
    const html = renderToStaticMarkup(createElement(Fragment, null, renderGuideStep(step)));
    expect(html).toContain('<code>{{x}}</code>');
    expect(html).toContain('<a href="https://a.example" target="_blank" rel="noopener noreferrer">link</a>');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  });
});
