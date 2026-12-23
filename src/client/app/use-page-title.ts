import { useEffect } from 'react';

const MAX_NAME = 80;

/** Título da aba com o nome do que está aberto; `null` enquanto o nome não chegou (fica o rótulo da rota). */
export const pageTitle = (name: string | null | undefined): string | null => {
  const clean = name?.replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  const chars = Array.from(clean);
  return `${chars.length > MAX_NAME ? `${chars.slice(0, MAX_NAME - 1).join('').trimEnd()}…` : clean} · nerd-watch`;
};

/**
 * Troca o rótulo genérico da rota ("Lista", "Pessoa") pelo nome do item, para distinguir abas, histórico e favoritos.
 * Não restaura nada ao sair: a navegação seguinte escreve o título da própria rota.
 */
export const usePageTitle = (name: string | null | undefined): void => {
  const title = pageTitle(name);
  useEffect(() => {
    if (title) document.title = title;
  }, [title]);
};
