import { useEffect, useState } from 'react';
import { getTitleStreams, listAddons, type TitleStreamsQuery } from '../api/stremio.ts';
import { addAnswer, type Collected, startCollect } from '../player/source-collector.ts';

export type ProgressiveStreams =
  | { status: 'loading'; collected: Collected | null }
  | { status: 'error'; collected: null }
  | { status: 'ready'; collected: Collected; done: boolean };

/**
 * Consulta um addon por vez (`only`) e entrega cada resposta assim que chega: a lista cresce em vez de esperar
 * o addon mais lento. A consulta refaz quando o conteúdo de `query` muda, nunca pela identidade do objeto.
 */
export function useProgressiveStreams(query: TitleStreamsQuery | null): ProgressiveStreams {
  const [state, setState] = useState<ProgressiveStreams>({ status: 'loading', collected: null });
  const key = query ? JSON.stringify(query) : '';

  useEffect(() => {
    if (!key) return;
    const q = JSON.parse(key) as TitleStreamsQuery;
    let alive = true;
    let acc: Collected | null = null;
    setState({ status: 'loading', collected: null });
    listAddons()
      .then((list) => list.filter((a) => a.enabled && (a.resources.includes('stream') || a.id === q.addonId)))
      .catch(() => null)
      .then((addons) => {
        if (!alive) return;
        // Lista indisponível: uma consulta só, como antes de existir a carga progressiva.
        if (!addons) {
          getTitleStreams(q)
            .then((dto) => alive && setState({ status: 'ready', done: true, collected: { dto, addons: [] } }))
            .catch(() => alive && setState({ status: 'error', collected: null }));
          return;
        }
        acc = startCollect(addons);
        setState(
          addons.length === 0 ? { status: 'ready', done: true, collected: acc } : { status: 'loading', collected: acc },
        );
        for (const addon of addons) {
          getTitleStreams({ ...q, only: addon.id })
            .catch(() => null)
            .then((answer) => {
              if (!alive || !acc) return;
              acc = addAnswer(acc, addon.id, answer);
              const done = acc.addons.every((a) => a.status !== 'pending');
              if (done && acc.addons.every((a) => a.status === 'error') && acc.dto.addons.length === 0)
                return setState({ status: 'error', collected: null });
              setState({ status: 'ready', done, collected: acc });
            });
        }
      });
    return () => {
      alive = false;
    };
  }, [key]);

  return state;
}
