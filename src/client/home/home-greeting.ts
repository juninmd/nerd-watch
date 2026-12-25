/**
 * Cabeçalho do início: saudação pela hora local e um resumo do dia. A primeira linha da tela fala do momento da
 * pessoa, não de como o app funciona; os números vêm junto quando os dados chegam.
 */

export const greetingFor = (hour: number): string => {
  if (hour < 5) return 'Boa madrugada';
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
};

/** "segunda-feira, 30 de novembro" no fuso do aparelho. */
export const todayLabel = (date: Date): string =>
  new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }).format(date);

/** "11:26", no relógio de 24 horas. */
export const clockLabel = (date: Date): string => new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date);

/** "3 em andamento · 8 na fila"; fila vazia ainda diz alguma coisa em vez de sobrar só a data. */
export const homeDigest = (watching: number, queued: number): string => {
  const parts: string[] = [];
  if (watching > 0) parts.push(`${watching} em andamento`);
  if (queued > 0) parts.push(`${queued} na fila`);
  return parts.length > 0 ? parts.join(' · ') : 'nada em andamento';
};
