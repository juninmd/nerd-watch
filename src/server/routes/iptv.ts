import { Hono } from 'hono';
import { config } from '../config/config.ts';
import { requestAllowed } from '../http/security.ts';
import { readToken } from '../providers/iptv/hls.ts';
import { serveStream } from '../providers/iptv/proxy.ts';
import { SourceError } from '../providers/sources/types.ts';

export const iptvRoutes = new Hono();

/** Segmentos e sub-manifestos de um canal HLS. Só abre o que um manifesto nosso citou (token assinado) e só em IP público. */
iptvRoutes.get('/hls', async (c) => {
  // Mesmo motivo da rota de reprodução: GET com efeito colateral caro (tráfego de saída) não pode ser disparado por outra aba.
  if (!requestAllowed('POST', c.req.header('Host') ?? '', c.req.header('Origin') ?? '', config.access.token !== undefined)) return c.json({ error: 'origem não permitida' }, 403);
  const url = await readToken(c.req.query('t') ?? '');
  if (!url) return c.json({ error: 'link do canal expirou; reabra o canal' }, 403);
  try {
    return await serveStream(url, c.req.header('Range'));
  } catch (err) {
    if (err instanceof SourceError) return c.json({ error: err.message }, err.status);
    return c.json({ error: 'não foi possível falar com o servidor do canal agora' }, 502);
  }
});
