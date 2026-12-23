/** Estado da leitura do canal inteiro, do jeito que a contagem e o rodapé precisam saber. */
export type LoadAllStatus =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'waiting'; seconds: number }
  | { kind: 'paused' }
  | { kind: 'rate-limited'; seconds: number }
  | { kind: 'error'; message: string };

export const isLoadingAll = (s: LoadAllStatus): boolean => s.kind === 'loading' || s.kind === 'waiting';

const videos = (n: number) => `${n} vídeo${n === 1 ? '' : 's'}`;

/** "12 s", "4 min", "2 h": o Telegram pode pedir de segundos a horas. */
export const waitLabel = (seconds: number): string => {
  if (seconds < 90) return `${Math.max(1, Math.round(seconds))} s`;
  if (seconds < 90 * 60) return `${Math.round(seconds / 60)} min`;
  return `${Math.round(seconds / 3600)} h`;
};

export interface CountInput {
  total: number;
  matches: number;
  visible: number;
  filtered: boolean;
  /** Ainda há vídeos mais antigos no Telegram que não vieram. */
  incomplete: boolean;
  status: LoadAllStatus;
}

/**
 * Linha de contagem da lista. Canal inteiro carregado: só a conta ("12 de 1200 vídeos"). Carregando: diz que ainda
 * está chegando. Parado no meio (pausa, erro, espera longa): o total diz "carregados", porque o resto não entra no filtro.
 */
export const videoCountLabel = ({ total, matches, visible, filtered, incomplete, status }: CountInput): string => {
  if (status.kind === 'waiting') return `O Telegram pediu uma pausa: continua em ${waitLabel(status.seconds)} · ${videos(total)} até agora`;
  if (status.kind === 'loading') return filtered ? `${matches} de ${videos(total)} até agora · carregando o canal…` : `Carregando… ${videos(total)}`;
  if (filtered) return incomplete ? `${matches} de ${videos(total)} carregado${total === 1 ? '' : 's'}` : `${matches} de ${videos(total)}`;
  return total > visible ? `mostrando ${visible} de ${total}` : '';
};
