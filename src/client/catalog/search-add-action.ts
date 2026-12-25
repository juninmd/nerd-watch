/**
 * Rótulo, ícone e estado do atalho "adicionar à biblioteca" do cartão de busca. Fica fora do componente para
 * o teste cobrir os três estados (parado, gravando, já adicionado) sem precisar de DOM.
 */
export type AddActionState = 'idle' | 'busy' | 'added';

export interface AddAction {
  label: string;
  icon: 'plus' | 'check';
  disabled: boolean;
}

export const addAction = (title: string, state: AddActionState): AddAction => {
  if (state === 'added') return { label: `${title} já está na biblioteca`, icon: 'check', disabled: true };
  if (state === 'busy') return { label: `Adicionando ${title} à biblioteca`, icon: 'plus', disabled: true };
  return { label: `Adicionar ${title} à biblioteca`, icon: 'plus', disabled: false };
};
