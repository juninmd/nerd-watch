const STATUS_PT: Record<string, string> = {
  Running: 'em exibição',
  Ended: 'encerrado',
  'To Be Determined': 'a definir',
  'In Development': 'em desenvolvimento',
  Released: 'lançado',
  'Returning Series': 'em exibição',
  Canceled: 'cancelado',
  Planned: 'planejado',
  'In Production': 'em produção',
  'Post Production': 'em pós-produção',
  Rumored: 'rumor',
};

/** Status da TVmaze/TMDB (chega em inglês) no masculino neutro, que combina com filme, série e anime; o que não está no mapa passa como veio. */
export const statusLabel = (status: string | null | undefined): string | null => (status ? (STATUS_PT[status] ?? status) : null);
