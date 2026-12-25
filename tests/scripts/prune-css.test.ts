import { describe, expect, test } from 'bun:test';
import { pruneSonidoCss, usedBlocks } from '../../scripts/prune-css.ts';

const used = usedBlocks(['className:`sn-button sn-button--$' + '{v}`', '"sn-card"']);
const prune = (css: string) => pruneSonidoCss(css, used);

describe('corte do CSS do Sonido', () => {
  test('fica o bloco citado com elementos e modificadores, sai o que ninguém usa', () => {
    expect(prune('.sn-button{a:1}.sn-button__icon{a:2}.sn-button--danger:hover{a:3}.sn-gantt__bar{a:4}')).toBe(
      '.sn-button{a:1}.sn-button__icon{a:2}.sn-button--danger:hover{a:3}',
    );
  });

  test('lista de seletores perde só os mortos; descendente de bloco morto também sai', () => {
    expect(prune('.sn-gantt,.sn-card>b,.sn-kanban .sn-card{a:1}')).toBe('.sn-card>b{a:1}');
  });

  test('nome de bloco montado em tempo de execução segura todos os que começam igual', () => {
    const css = '.sn-tone-red{a:1}.sn-tone-blue__dot{a:2}.sn-gantt{a:3}';
    expect(pruneSonidoCss(css, usedBlocks(['`sn-tone-$' + '{t}`']))).toBe('.sn-tone-red{a:1}.sn-tone-blue__dot{a:2}');
    expect(pruneSonidoCss(css, usedBlocks(['`sn-$' + '{x}`']))).toBe(css);
  });

  test('alternativa ou negação entre parênteses não condena a regra', () => {
    const css = '.sn-card:not(.sn-kanban){a:1}:is(.sn-gantt,.sn-card) i{a:2}';
    expect(prune(css)).toBe(css);
  });

  test('grupo vazio some, inclusive aninhado; o resto dos @ e as variáveis ficam', () => {
    expect(prune('@layer a{@media (width>1px){.sn-gantt{a:1}}}@layer a{:root{--sn-x:1}.sn-card{b:1}}')).toBe(
      '@layer a{:root{--sn-x:1}.sn-card{b:1}}',
    );
    const keep = '@layer a,b;@keyframes sn-gantt-in{0%{a:1}to{a:2}}@font-face{src:url("x{};.woff2")}';
    expect(prune(keep)).toBe(keep);
  });

  test('classe de fora do Sonido passa intacta, com escape do Tailwind e chave dentro de string', () => {
    const css = '.w-\\[calc\\(100\\%-2px\\)\\]{a:1}.x:before{content:"}{"}.y[data-a="b,c"],.z{a:2}/* .sn-gantt{ */';
    expect(prune(css)).toBe(css);
  });
});
