import { type Context, Hono, type MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { DEFAULT_SESSION_DAYS, isPublicPath, isSecureRequest, newGeneration, safeEqual, sessionExpiry, sessionTtlMs, sessionValue } from './access.ts';
import { loginPage } from './access-page.ts';
import { createRateLimiter } from '../lib/rate-limit.ts';

export const SESSION_COOKIE = 'nerd_watch_session';
/** Em https o nome leva `__Host-`: o navegador só aceita com `Secure`, `Path=/` e sem `Domain`, então um subdomínio vizinho não o sobrescreve. */
export const SECURE_SESSION_COOKIE = `__Host-${SESSION_COOKIE}`;

/** Falhas (formulário ou Bearer) por janela. A janela é global ao processo: memória limitada a `MAX` timestamps. */
const LOGIN_MAX_FAILURES = 10;
const LOGIN_WINDOW_MS = 15 * 60_000;
const MAX_FORM_BYTES = 16384;
const MAX_TOKEN_CHARS = 4096;

/** Sem regex: `^Bearer\s+(.+?)\s*$` backtrackea de forma quadrática num cabeçalho com muitos espaços, antes de qualquer auth. */
const bearerToken = (auth: string | undefined): string | undefined => {
  if (auth === undefined) return undefined;
  const value = auth.trim();
  if (value.slice(0, 7).toLowerCase() !== 'bearer ') return undefined;
  const token = value.slice(7).trim();
  return token === '' ? undefined : token;
};
const PAGE_CSP = "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'";

export interface AccessOptions {
  token: string;
  /** Lê `X-Forwarded-Proto` para decidir o `Secure` do cookie. Só ligue atrás de um proxy que você controla. */
  trustProxy: boolean;
  now?: () => number;
  /** Validade do cookie de sessão, em dias (`ACCESS_SESSION_DAYS`). Padrão 7. */
  sessionDays?: number;
  /** Convidado do "assistir junto": libera só a sala dele e o vídeo dela, sem o token (ver `routes/party.ts`). */
  allowGuest?: (c: Context) => boolean;
}

export interface Access {
  /** Protege tudo que não é público. Deve ser montado depois da checagem de Host/Origin. */
  guard: MiddlewareHandler;
  /** `GET/POST /login` e `POST /logout`. */
  routes: Hono;
}

/** Lê o corpo até `max` bytes e cancela ao passar: rota pública não pode guardar corpo sem limite (chunked). */
const readCapped = async (req: Request, max: number): Promise<string | undefined> => {
  const declared = Number(req.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > max) {
    await req.body?.cancel().catch(() => undefined);
    return undefined;
  }
  if (!req.body) return '';
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > max) {
        await reader.cancel().catch(() => undefined);
        return undefined;
      }
      chunks.push(value);
    }
  } catch {
    await reader.cancel().catch(() => undefined);
    return '';
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
};

const pageResponse = (c: Context, message: string | undefined, status: 200 | 401 | 413 | 429) => {
  c.header('Cache-Control', 'no-store');
  // O formulário POST precisa enviar sua origem local; no-referrer a transforma em null no navegador.
  c.header('Referrer-Policy', 'same-origin');
  c.header('Content-Security-Policy', PAGE_CSP);
  return c.html(loginPage(message), status);
};

/**
 * Estado em memória de uma instância: a geração (troca no logout e a cada boot) e o limitador de falhas.
 * Nada disso vai para disco nem para log.
 */
export const createAccess = (opts: AccessOptions): Access => {
  const { token, trustProxy } = opts;
  const failures = createRateLimiter('login', LOGIN_MAX_FAILURES, LOGIN_WINDOW_MS, opts.now);
  let generation = newGeneration();
  const now = opts.now ?? Date.now;
  const ttl = sessionTtlMs(opts.sessionDays ?? DEFAULT_SESSION_DAYS);

  const secure = (c: Context): boolean => isSecureRequest(c.req.url, c.req.header('X-Forwarded-Proto'), trustProxy);
  const cookieName = (c: Context): string => (secure(c) ? SECURE_SESSION_COOKIE : SESSION_COOKIE);

  /** Expiração da sessão do cookie (qualquer um dos dois nomes), ou `null` se não há sessão válida. */
  const sessionEnd = (c: Context): number | null =>
    sessionExpiry(token, generation, getCookie(c, SECURE_SESSION_COOKIE), now()) ??
    sessionExpiry(token, generation, getCookie(c, SESSION_COOKIE), now());
  const hasValidSession = (c: Context): boolean => sessionEnd(c) !== null;

  const cookieFlags = (c: Context) => ({
    httpOnly: true,
    sameSite: 'Strict' as const,
    path: '/',
    secure: secure(c),
  });

  const issueSession = (c: Context): void => {
    const expiresAt = now() + ttl;
    setCookie(c, cookieName(c), sessionValue(token, generation, expiresAt), { ...cookieFlags(c), maxAge: Math.floor(ttl / 1000) });
  };

  const guard: MiddlewareHandler = async (c, next) => {
    const rawPath = new URL(c.req.url).pathname;
    if (isPublicPath(c.req.method, rawPath, c.req.path)) return next();

    const presented = bearerToken(c.req.header('Authorization'));
    // A credencial correta entra mesmo com a janela cheia: o limite existe para
    // frear tentativa errada, não para trancar o dono fora do próprio app.
    if (presented !== undefined && safeEqual(presented, token)) return next();
    if (presented !== undefined && failures.isFull()) {
      c.header('Retry-After', String(Math.ceil(LOGIN_WINDOW_MS / 1000)));
      return c.json({ error: 'muitas tentativas, aguarde alguns minutos' }, 429);
    }
    const end = sessionEnd(c);
    if (end !== null) {
      // Renovação deslizante: com menos de 1/4 do prazo sobrando, quem está usando ganha um prazo novo.
      if (end - now() < ttl / 4) issueSession(c);
      return next();
    }
    if (presented === undefined && opts.allowGuest?.(c)) return next();
    // Só erro de Bearer conta: uma requisição sem credenciais não é tentativa de adivinhar nada.
    if (presented !== undefined) failures.acquire();
    return c.json({ error: 'acesso negado: informe o token de acesso' }, 401, {
      'WWW-Authenticate': 'Bearer realm="nerd-watch"',
    });
  };

  const routes = new Hono();

  routes.get('/login', (c) => pageResponse(c, undefined, 200));

  routes.post('/login', async (c) => {
    // Corpo antes da checagem de limite: o `await` poderia deixar a janela cheia entre o teste e a contagem.
    const body = await readCapped(c.req.raw, MAX_FORM_BYTES);
    if (body === undefined) return pageResponse(c, undefined, 413);
    const field = new URLSearchParams(body).get('token') ?? '';
    const candidate = field.length <= MAX_TOKEN_CHARS ? field : '';

    // A credencial correta passa mesmo com a janela cheia; só a errada é limitada.
    const validCandidate = candidate !== '' && safeEqual(candidate, token);
    if (!validCandidate && failures.isFull()) {
      c.header('Retry-After', String(Math.ceil(LOGIN_WINDOW_MS / 1000)));
      return pageResponse(c, 'Muitas tentativas. Aguarde alguns minutos.', 429);
    }
    if (validCandidate) {
      issueSession(c);
      return c.redirect('/', 303);
    }
    failures.acquire();
    return pageResponse(c, 'Token inválido.', 401);
  });

  routes.post('/logout', (c) => {
    // Só quem já tem sessão derruba as outras: senão qualquer um sem token poderia deslogar o dono em loop.
    if (hasValidSession(c)) generation = newGeneration();
    deleteCookie(c, SESSION_COOKIE, cookieFlags(c));
    if (secure(c)) deleteCookie(c, SECURE_SESSION_COOKIE, cookieFlags(c));
    return c.redirect('/login', 303);
  });

  return { guard, routes };
};
