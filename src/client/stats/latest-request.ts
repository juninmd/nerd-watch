/**
 * Só o pedido mais recente pode aplicar a resposta: quem começou depois vence, mesmo que a resposta antiga
 * chegue por último e o aborto não tenha chegado a tempo.
 */
export const createLatestGate = () => {
  let current = 0;
  return {
    /** Registra um pedido novo e devolve a checagem "ainda sou o mais recente?". */
    begin: (): (() => boolean) => {
      current += 1;
      const id = current;
      return () => id === current;
    },
  };
};
