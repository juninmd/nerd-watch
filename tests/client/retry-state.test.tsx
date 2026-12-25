import { describe, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { RetryState } from '../../src/client/ui/retry-state.tsx';

// O botão vive dentro do EmptyState do Sonido: o teste de servidor confere o texto e a ligação do clique.
describe('RetryState', () => {
  test('mostra título, motivo e a ação "Tentar de novo"', () => {
    const html = renderToStaticMarkup(
      <RetryState title="Não foi possível carregar o diário" description="O servidor pode estar parado." onRetry={() => undefined} />,
    );
    expect(html).toContain('Não foi possível carregar o diário');
    expect(html).toContain('O servidor pode estar parado.');
    expect(html).toContain('Tentar de novo');
  });

  test('o botão chama o callback recebido', () => {
    let calls = 0;
    const tree = RetryState({ title: 'Falha', onRetry: () => (calls += 1) }) as unknown as {
      props: { action: { props: { onClick: () => void } } };
    };
    tree.props.action.props.onClick();
    expect(calls).toBe(1);
  });
});
