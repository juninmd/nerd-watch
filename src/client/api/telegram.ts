import { getJson, json } from './http.ts';
import type { LibraryEntryDto } from './library.ts';

export type TelegramChannelMode = 'public' | 'personal' | 'bot' | 'drive' | 'local' | 'webdav' | 'dropbox' | 'onedrive' | 'jellyfin' | 'plex' | 'peertube' | 's3' | 'youtube' | 'torrent' | 'dailymotion' | 'archive' | 'iptv';

export type TelegramChannelKind = 'channel' | 'group' | 'forum';

export interface TelegramChannelDto {
  titleId: string;
  handle: string;
  mode: TelegramChannelMode;
  title: string;
  posterUrl: string | null;
  description: string | null;
  /** Fontes sem página própria (pasta local, torrent) não têm link. */
  link: string | null;
  itemCount: number;
  /** Canal, grupo ou fórum; nulo enquanto o Telegram não disse (canais antigos, pastas e outras fontes). */
  kind: TelegramChannelKind | null;
  /** Ainda há vídeos mais antigos no Telegram para carregar. */
  canLoadMore: boolean;
}

export interface TelegramChannelListResponse {
  channels: TelegramChannelDto[];
}

export const listTelegramChannels = (signal?: AbortSignal): Promise<TelegramChannelListResponse> =>
  getJson<TelegramChannelListResponse>('/api/telegram/channels', signal);

export const addTelegramChannel = (handle: string, mode: TelegramChannelMode, kind?: TelegramChannelKind): Promise<TelegramChannelDto> =>
  fetch('/api/telegram/channels', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ handle, mode, kind }),
  }).then((r) => json<TelegramChannelDto>(r));

export interface TelegramItemDto {
  messageId: string;
  caption: string | null;
  durationSeconds: number | null;
  thumbnailUrl: string | null;
  postedAt: string | null;
  /** Iframe de embed quando a fonte só toca assim (YouTube). Ausente: o player do app. */
  embedUrl?: string;
  /** Canal de IPTV em HLS: o player usa hls.js (Chrome e o WebView do Windows não tocam HLS sozinhos). */
  hls?: boolean;
  /** Episódio da biblioteca ao qual o vídeo está vinculado (sugerido ou confirmado). */
  link?: TelegramItemLinkDto | null;
  /** Nome do arquivo no Telegram (conta pessoal/bot); origens sem nome devolvem null. */
  fileName?: string | null;
  /** Tópico do fórum; ausente/nulo = fora de tópico. */
  topicId?: string | null;
}

export interface TelegramItemLinkDto {
  titleId: string;
  title: string | null;
  posterUrl: string | null;
  seasonNumber: number;
  episodeNumber: number;
  episodeEnd: number | null;
  status: 'suggested' | 'linked';
  source: 'auto' | 'manual';
  confidence: number | null;
}

export interface TelegramChannelDetailDto extends TelegramChannelDto {
  library: LibraryEntryDto | null;
  items: TelegramItemDto[];
  /** Tópicos do fórum e mensagens fixadas (conta pessoal). Vazios até a primeira sincronização. */
  topics?: Array<{ topicId: string; title: string; pinned: boolean }>;
  pins?: Array<{ messageId: string; text: string | null; postedAt: string | null }>;
  syncedAt?: string | null;
}

/** Busca no Telegram os tópicos e as mensagens fixadas e guarda; o detalhe do canal passa a devolvê-los. */
export const syncTelegramChannelMeta = (titleId: string): Promise<{ syncedAt: string | null }> =>
  fetch(`/api/telegram/channels/${titleId}/sync-meta`, { method: 'POST' }).then((r) => json<{ syncedAt: string | null }>(r));

/** `fillThumbs`: a página do canal espera as miniaturas que faltam; a tela de reprodução só quer a lista. */
export const getTelegramChannel = (titleId: string, opts: { fillThumbs?: boolean } = {}, signal?: AbortSignal): Promise<TelegramChannelDetailDto> =>
  getJson<TelegramChannelDetailDto>(`/api/telegram/channels/${titleId}${opts.fillThumbs ? '?thumbs=fill' : ''}`, signal);

export const refreshTelegramChannel = (titleId: string): Promise<{ itemCount: number }> =>
  fetch(`/api/telegram/channels/${titleId}/refresh`, { method: 'POST' }).then((r) => json<{ itemCount: number }>(r));

export interface LoadMoreResultDto {
  added: number;
  total: number;
  exhausted: boolean;
  /** Os vídeos desta página, do mais novo pro mais antigo, já com miniatura local. */
  items: TelegramItemDto[];
}

/** O Telegram pediu para esperar (FLOOD_WAIT, ou 429 da prévia pública): o servidor repassa o tempo em `Retry-After`. */
export class TelegramRetryLaterError extends Error {
  readonly seconds: number;
  constructor(message: string, seconds: number) {
    super(message);
    this.name = 'TelegramRetryLaterError';
    this.seconds = seconds;
  }
}

/** Outra leitura do mesmo canal ainda está em andamento no servidor (409): é só esperar ela acabar. */
export class TelegramChannelBusyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TelegramChannelBusyError';
  }
}

/** Sem cabeçalho legível o servidor ainda disse 429: espera meio minuto, o teto que ele mesmo aguenta numa requisição. */
const RETRY_AFTER_FALLBACK_SECONDS = 30;

/** Lê do Telegram a próxima página de vídeos mais antigos do canal. 429 e 409 viram erros próprios para quem quer esperar e seguir. */
export const loadMoreTelegramHistory = async (titleId: string, signal?: AbortSignal): Promise<LoadMoreResultDto> => {
  const res = await fetch(`/api/telegram/channels/${titleId}/load-more`, { method: 'POST', ...(signal ? { signal } : {}) });
  if (res.status === 429 || res.status === 409) {
    const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
    const message = typeof body?.error === 'string' ? body.error : `erro ${res.status}`;
    if (res.status === 409) throw new TelegramChannelBusyError(message);
    const header = Number(res.headers.get('Retry-After'));
    throw new TelegramRetryLaterError(message, Number.isFinite(header) && header > 0 ? header : RETRY_AFTER_FALLBACK_SECONDS);
  }
  return json<LoadMoreResultDto>(res);
};

export interface SearchChannelResultDto {
  found: number;
  added: number;
  total: number;
}

/** Busca o texto no canal inteiro (no Telegram) e guarda os achados na lista do canal. */
export const searchTelegramHistory = (titleId: string, q: string): Promise<SearchChannelResultDto> =>
  fetch(`/api/telegram/channels/${titleId}/search`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q }) }).then((r) =>
    json<SearchChannelResultDto>(r),
  );

export const deleteTelegramChannel = (titleId: string): Promise<void> =>
  fetch(`/api/telegram/channels/${titleId}`, { method: 'DELETE' }).then((res) => {
    if (!res.ok) throw new Error('não foi possível remover o canal');
  });

export const bulkDeleteTelegramChannels = (ids: string[]): Promise<{ removed: number }> =>
  fetch('/api/telegram/channels/bulk-delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids }),
  }).then((r) => json<{ removed: number }>(r));

export interface MyTelegramChannelDto {
  title: string;
  /** `usuario` (público) ou `c/<id>` (privado). */
  handle: string;
  members: number | null;
  kind: TelegramChannelKind;
  added: boolean;
}

export const listMyTelegramChannels = (): Promise<{ channels: MyTelegramChannelDto[] }> =>
  fetch('/api/telegram/my-channels').then((r) => json<{ channels: MyTelegramChannelDto[] }>(r));

export const telegramPlayUrl =(titleId: string, messageId: string): string =>
  `/api/telegram/channels/${titleId}/items/${encodeURIComponent(messageId)}/play`;

export interface TelegramPersonalAccount {
  name: string;
  username: string | null;
  /** URL da foto de perfil (com `v` = photoId, então troca de foto invalida o cache); `null` sem foto. */
  avatarUrl: string | null;
}

export interface TelegramSettingsStatus {
  botTokenConfigured: boolean;
  apiCredentialsConfigured: boolean;
  personalConfigured: boolean;
  /** Conta da session pessoal; `null` sem session ou antes da primeira verificação. */
  personalAccount: TelegramPersonalAccount | null;
}

/** `verify` pergunta ao Telegram se a sessão ainda vale (mais lento); sem ele a leitura é só local. */
export const getTelegramSettings = (verify = false): Promise<TelegramSettingsStatus> =>
  fetch(`/api/telegram/settings${verify ? '?verify=1' : ''}`).then((r) => json<TelegramSettingsStatus>(r));

export const saveTelegramSettings = (input: { botToken?: string; apiId?: number; apiHash?: string }): Promise<TelegramSettingsStatus> =>
  fetch('/api/telegram/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }).then(
    (r) => json<TelegramSettingsStatus>(r),
  );

export type TelegramLoginState =
  | { status: 'idle' }
  | { status: 'pending'; token: string; expires: number }
  | { status: 'need_password'; hint: string }
  | { status: 'success' }
  | { status: 'error'; message: string };

export const startTelegramLogin = (): Promise<{ ok: true }> =>
  fetch('/api/telegram/settings/login/start', { method: 'POST' }).then((r) => json<{ ok: true }>(r));

export const getTelegramLoginStatus = (): Promise<TelegramLoginState> =>
  fetch('/api/telegram/settings/login/status').then((r) => json<TelegramLoginState>(r));

export const submitTelegramLoginPassword = (password: string): Promise<{ ok: true }> =>
  fetch('/api/telegram/settings/login/password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  }).then((r) => json<{ ok: true }>(r));

export const cancelTelegramLogin = (): Promise<{ ok: true }> =>
  fetch('/api/telegram/settings/login/cancel', { method: 'POST' }).then((r) => json<{ ok: true }>(r));

/** Encerra a sessão da conta pessoal (no Telegram e localmente). */
export const logoutTelegram = (): Promise<TelegramSettingsStatus> =>
  fetch('/api/telegram/settings/login/logout', { method: 'POST' }).then((r) => json<TelegramSettingsStatus>(r));


export interface TelegramRecentItemDto extends TelegramItemDto {
  channelId: string;
  channelTitle: string;
  handle: string;
}

export const listRecentTelegramItems = (limit = 12): Promise<{ items: TelegramRecentItemDto[] }> =>
  fetch(`/api/telegram/recent?limit=${limit}`).then((r) => json<{ items: TelegramRecentItemDto[] }>(r));

/** Completa nome, foto e descrição dos canais adicionados só pelo @. */
export const refreshTelegramChannelInfo = (): Promise<{ checked: number; updated: number }> =>
  fetch('/api/telegram/channels/refresh-info', { method: 'POST' }).then((r) => json<{ checked: number; updated: number }>(r));

/** Vínculo de um vídeo do canal com um episódio da biblioteca: sugestão para confirmar, ou confirmado. */
const postLink = (channelId: string, path: string, method: 'POST' | 'DELETE', body?: unknown) =>
  fetch(`/api/telegram/channels/${channelId}/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).then((r) => json<unknown>(r));

export const linkTelegramItem = (
  channelId: string,
  messageId: string,
  link: { titleId: string; seasonNumber: number; episodeNumber: number },
): Promise<{ link: TelegramItemLinkDto | null }> =>
  postLink(channelId, `items/${encodeURIComponent(messageId)}/link`, 'POST', link) as Promise<{ link: TelegramItemLinkDto | null }>;

/** "Sem vínculo": o automático respeita essa decisão e não volta a sugerir o vídeo. */
export const unlinkTelegramItem = (channelId: string, messageId: string): Promise<{ link: null }> =>
  postLink(channelId, `items/${encodeURIComponent(messageId)}/link`, 'DELETE') as Promise<{ link: null }>;

export const refreshTelegramLinks = (channelId: string): Promise<{ linked: number; suggested: number; unlinked: number }> =>
  postLink(channelId, 'links/refresh', 'POST') as Promise<{ linked: number; suggested: number; unlinked: number }>;

export const acceptTelegramSuggestions = (channelId: string): Promise<{ accepted: number }> =>
  postLink(channelId, 'links/accept-suggestions', 'POST') as Promise<{ accepted: number }>;
