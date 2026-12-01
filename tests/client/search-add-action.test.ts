import { describe, expect, test } from 'bun:test';
import { addAction } from '../../src/client/catalog/search-add-action.ts';

describe('atalho de adicionar da busca', () => {
  test('parado pede a ação com o nome do título', () => {
    expect(addAction('Alta Mar', 'idle')).toEqual({
      label: 'Adicionar Alta Mar à biblioteca',
      icon: 'plus',
      disabled: false,
    });
  });

  // Enquanto grava, o botão não pode aceitar outro clique nem prometer o mesmo rótulo.
  test('gravando desabilita e anuncia o que está acontecendo', () => {
    const action = addAction('Alta Mar', 'busy');
    expect(action.disabled).toBe(true);
    expect(action.label).toBe('Adicionando Alta Mar à biblioteca');
  });

  // Depois de adicionar, o cartão continua na lista: o botão vira confirmação e não repete o pedido.
  test('já adicionado vira confirmação desabilitada', () => {
    const action = addAction('Alta Mar', 'added');
    expect(action.disabled).toBe(true);
    expect(action.icon).toBe('check');
    expect(action.label).toBe('Alta Mar já está na biblioteca');
  });
});
