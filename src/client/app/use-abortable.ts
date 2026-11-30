import { useCallback, useEffect, useMemo, useState } from 'react';

export interface Abortable {
  /** Sinal da tentativa atual: passe para as chamadas de API do efeito. */
  signal: AbortSignal;
  /** Aborta o que está em voo e refaz o efeito que depende de `signal`. */
  reload: () => void;
}

/**
 * Requisição que morre com a tela: sair da rota, pedir "tentar de novo" ou trocar a `key` (outra consulta)
 * cancela o pedido anterior no lugar de deixar a resposta atrasada mexer em estado que já mudou.
 */
export const useAbortable = (key?: unknown): Abortable => {
  const [attempt, setAttempt] = useState(0);
  // Um controlador por consulta/tentativa; a limpeza do efeito aborta o anterior quando ele é trocado.
  const controller = useMemo(() => new AbortController(), [key, attempt]);
  useEffect(() => () => controller.abort(), [controller]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  return { signal: controller.signal, reload };
};
