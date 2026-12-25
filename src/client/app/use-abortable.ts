import { useCallback, useEffect, useState } from 'react';

export interface Abortable {
  /** Sinal da tentativa atual: passe para as chamadas de API do efeito. */
  signal: AbortSignal;
  /** Aborta o que está em voo e refaz o efeito que depende de `signal`. */
  reload: () => void;
}

/**
 * Requisição que morre com a tela: sair da rota, pedir "tentar de novo" ou trocar a `key` (outra consulta)
 * cancela o pedido anterior no lugar de deixar a resposta atrasada mexer em estado que já mudou.
 * `key` deve ser primitiva (string, número) para a comparação por `!==` ser estável.
 */
export const useAbortable = (key?: unknown): Abortable => {
  const [attempt, setAttempt] = useState(0);
  // Controlador no estado, não em useMemo: o React pode descartar o cache do useMemo e perder o controlador.
  const [scope, setScope] = useState(() => ({ key, attempt, controller: new AbortController() }));
  // Troca de chave ou de tentativa gera controlador novo na própria renderização (estado derivado).
  if (scope.key !== key || scope.attempt !== attempt) {
    setScope({ key, attempt, controller: new AbortController() });
  }
  const { controller } = scope;
  // A limpeza aborta o controlador da tentativa anterior, ou o atual ao desmontar.
  useEffect(() => () => controller.abort(), [controller]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return { signal: controller.signal, reload };
};
