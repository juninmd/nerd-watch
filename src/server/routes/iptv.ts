import { Hono } from 'hono';
import { guardInput, readJsonObject } from '../http/json-body.ts';
import { config } from '../config/config.ts';
import { requestAllowed } from '../http/security.ts';
import { readToken } from '../providers/iptv/hls.ts';
import { serveStream } from '../providers/iptv/proxy.ts';
import { probeXtream } from '../providers/iptv/xtream-api.ts';
import { parseXtreamLogin } from '../providers/iptv/xtream.ts';
import { SourceError } from '../providers/sources/types.ts';

export const iptvRoutes = new Hono();

/** Segmentos e sub-manifestos de um canal HLS. Só abre o que um manifesto nosso citou (token assinado) e só em IP público. */
iptvRoutes.get('/hls', async (c) => {
  // Mesmo motivo da rota de reprodução: GET com efeito colateral caro (tráfego de saída) não pode ser disparado por outra aba.
  if (!requestAllowed('POST', c.req.header('Host') ?? '', c.req.header('Origin') ?? '', config.access.token !== undefined)) return c.json({ error: 'origem não permitida' }, 403);
  const token = await readToken(c.req.query('t') ?? '');
  if (!token) return c.json({ error: 'link do canal expirou; reabra o canal' }, 403);
  try {
    return await serveStream(token.url, c.req.header('Range'), token.hints);
  } catch (err) {
    if (err instanceof SourceError) return c.json({ error: err.message }, err.status);
    return c.json({ error: 'não foi possível falar com o servidor do canal agora' }, 502);
  }
});

/** "Testar conexão" do cartão IPTV: confere usuário e senha e devolve validade, conexões e as categorias com contagem. Nada é gravado. */
iptvRoutes.post('/probe', (c) =>
  guardInput(c, async () => {
    const body = await readJsonObject(c, 16 * 1024);
    const login = parseXtreamLogin(String(body.server ?? ''), String(body.username ?? ''), String(body.password ?? ''));
    if (!login) return c.json({ error: 'informe o servidor, o usuário e a senha' }, 400);
    try {
      return c.json(await probeXtream(login));
    } catch (err) {
      if (err instanceof SourceError) return c.json({ error: err.message }, err.status);
      return c.json({ error: 'não foi possível falar com o servidor agora' }, 502);
    }
  }),
);
