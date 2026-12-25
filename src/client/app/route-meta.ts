/** Rótulo pt-BR de cada rota: alimenta o `<title>` da aba e o anúncio do leitor de tela. Sem DOM, para ser testável. */
const EXACT_LABELS: Record<string, string> = {
  '/': 'Início',
  '/library': 'Biblioteca',
  '/my-list': 'Biblioteca',
  '/agenda': 'Agenda',
  '/calendar': 'Agenda',
  '/stats': 'Estatísticas',
  '/sessao': 'Sessão agora',
  '/diary': 'Diário',
  '/telegram': 'Canais',
  '/connections': 'Conexões',
  '/data': 'Importar e backup',
  '/credentials': 'Credenciais',
  '/settings': 'Ajustes e avisos',
  '/lists': 'Listas',
  '/public-domain': 'Domínio público',
  '/addons': 'Addons do Stremio',
  '/search': 'Busca',
  '/descobrir': 'Descobrir',
};

export const NOT_FOUND_LABEL = 'Página não encontrada';

const MAX_QUERY_IN_TITLE = 60;

export const routeLabel = (path: string, query: URLSearchParams): string => {
  if (path === '/search') {
    const q = query.get('q')?.trim().slice(0, MAX_QUERY_IN_TITLE);
    return q ? `Busca: ${q}` : 'Busca';
  }
  if (Object.hasOwn(EXACT_LABELS, path)) return EXACT_LABELS[path] as string;
  if (path.startsWith('/telegram/')) return 'Canal do Telegram';
  if (path.startsWith('/watch/') || path.startsWith('/play/')) return 'Assistir';
  if (path.startsWith('/title/')) return 'Título';
  if (path.startsWith('/lists/')) return 'Lista';
  if (path.startsWith('/nasa/')) return 'NASA';
  if (path.startsWith('/peertube/')) return 'PeerTube';
  if (path.startsWith('/person/')) return 'Pessoa';
  if (path.startsWith('/addons/')) return 'Addon do Stremio';
  if (path.startsWith('/commons/')) return 'Wikimedia Commons';
  return NOT_FOUND_LABEL;
};

export const routeTitle = (path: string, query: URLSearchParams): string => `${routeLabel(path, query)} · nerd-watch`;
