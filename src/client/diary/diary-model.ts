import type { DiaryEntryDto } from '../api/library.ts';

export interface DiaryMonth {
  key: string;
  label: string;
  entries: DiaryEntryDto[];
}

const monthLabel = (d: Date): string => {
  const text = d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return text.charAt(0).toLocaleUpperCase('pt-BR') + text.slice(1);
};

/** Agrupa por mês local, mantendo a ordem recebida (já vem do mais recente ao mais antigo). */
export const groupByMonth = (entries: DiaryEntryDto[]): DiaryMonth[] => {
  const months: DiaryMonth[] = [];
  for (const entry of entries) {
    const d = new Date(entry.at);
    const key = `${d.getFullYear()}-${d.getMonth() + 1}`;
    const last = months[months.length - 1];
    if (last?.key === key) last.entries.push(entry);
    else months.push({ key, label: monthLabel(d), entries: [entry] });
  }
  return months;
};

export const dayLabel = (iso: string): string => new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });

export const ratingLabel = (rating: number | null): string => (rating === null ? 'sem nota' : `nota ${rating}/10`);
