import { Button, EmptyState, Select, Skeleton, Stack, Text } from '@juninmd/sonido';
import { useEffect, useMemo, useState } from 'react';
import { isAbortError } from '../api/http.ts';
import { listSessionOptions, type SessionOptionDto } from '../api/recommendations.ts';
import { navigate } from '../app/router.ts';
import { useAbortable } from '../app/use-abortable.ts';
import { Icon } from '../ui/icon.tsx';
import { PageHead } from '../ui/page-head.tsx';
import { PosterCard } from '../ui/poster-card.tsx';
import { RetryState } from '../ui/retry-state.tsx';
import { StatStrip } from '../ui/stat-strip.tsx';
import { titlePath } from '../ui/title-link.ts';
import {
  DEFAULT_SESSION_MINUTES,
  filterSessionOptions,
  formatSessionMinutes,
  missingRuntimeCount,
  rankSessionOptions,
  SESSION_MINUTES,
  type SessionKind,
  sessionGenres,
  sessionPickMeta,
} from './session-model.ts';

const KIND_OPTIONS: Array<{ value: SessionKind; label: string }> = [
  { value: 'all', label: 'Filmes e séries' },
  { value: 'movie', label: 'Só filmes' },
  { value: 'episode', label: 'Só séries' },
];

type Load = SessionOptionDto[] | 'loading' | 'error';

/**
 * "Sessão agora": o tempo que a pessoa tem vira filtro de duração. Cruza filmes do "quero ver" com o próximo
 * episódio das séries em andamento e mostra primeiro quem mais aproveita o tempo disponível.
 */
export function SessionPage() {
  const [items, setItems] = useState<Load>('loading');
  const [minutes, setMinutes] = useState<number>(DEFAULT_SESSION_MINUTES);
  const [kind, setKind] = useState<SessionKind>('all');
  const [genre, setGenre] = useState('');
  const { signal, reload } = useAbortable();

  useEffect(() => {
    setItems('loading');
    listSessionOptions(signal)
      .then((data) => {
        if (!signal.aborted) setItems(data.items);
      })
      .catch((err: unknown) => {
        if (!isAbortError(err) && !signal.aborted) setItems('error');
      });
  }, [signal]);

  const list = Array.isArray(items) ? items : [];
  const genres = useMemo(() => sessionGenres(list), [list]);
  // Gênero escolhido pode sumir quando a lista recarrega: cai em "todos" em vez de filtro invisível.
  const activeGenre = genres.includes(genre) ? genre : '';
  const filters = { minutes, kind, genre: activeGenre };
  const picks = useMemo(() => rankSessionOptions(list, filters), [list, minutes, kind, activeGenre]);
  const fits = useMemo(() => filterSessionOptions(list, filters).length, [list, minutes, kind, activeGenre]);
  const missing = useMemo(() => missingRuntimeCount(list, { kind, genre: activeGenre }), [list, kind, activeGenre]);

  const stats = [
    { label: 'Tempo disponível', value: formatSessionMinutes(minutes) },
    { label: 'Cabem no tempo', value: `${fits} ${fits === 1 ? 'opção' : 'opções'}` },
    ...(missing > 0 ? [{ label: 'Sem duração', value: String(missing), hint: 'fora do cálculo' }] : []),
  ];

  return (
    <Stack gap="lg">
      <PageHead
        title="Sessão agora"
        description="Diga quanto tempo você tem: filmes do seu “quero ver” e o próximo episódio das séries em andamento, ordenados pelo que aproveita melhor o tempo."
      />
      <section className="toolbar" aria-label="Tempo e filtros da sessão">
        <Select
          label="Tempo disponível"
          options={SESSION_MINUTES.map((m) => ({ value: String(m), label: formatSessionMinutes(m) }))}
          value={String(minutes)}
          onChange={(v) => setMinutes(Number(v))}
        />
        <Select label="Tipo" options={KIND_OPTIONS} value={kind} onChange={(v) => setKind(v as SessionKind)} />
        <Select
          label="Gênero"
          options={[{ value: '', label: 'Todos' }, ...genres.map((g) => ({ value: g, label: g }))]}
          value={activeGenre}
          onChange={setGenre}
        />
      </section>

      <Stack gap="md" aria-live="polite" aria-busy={items === 'loading'}>
        {items === 'loading' && <Skeleton label="Carregando a sua fila…" rows={5} />}
        {items === 'error' && <RetryState title="Não foi possível carregar a sua fila agora." onRetry={reload} />}
        {items !== 'loading' && items !== 'error' && (
          <>
            <StatStrip items={stats} />
            {picks.length === 0 ? (
              <EmptyState
                icon={<Icon name="clock" />}
                title={`Nada da sua fila cabe em ${formatSessionMinutes(minutes)}`}
                description="Entram filmes do “quero ver” e o próximo episódio das séries em andamento. Aumente o tempo ou limpe o filtro de gênero."
                action={
                  <Button variant="secondary" size="sm" href="#/library">
                    Ver biblioteca
                  </Button>
                }
              />
            ) : (
              <>
                <Text as="p" size="sm" tone="dim">
                  Do melhor encaixe para o que sobra mais tempo. “No limite” é quando a duração bate com o seu tempo.
                </Text>
                <div className="poster-grid">
                  {picks.map((pick, i) => (
                    <PosterCard
                      key={`${pick.item.kind}:${pick.item.titleId}`}
                      title={pick.item.title}
                      posterUrl={pick.item.posterUrl}
                      meta={sessionPickMeta(pick)}
                      score={pick.item.voteAverage}
                      rank={i + 1}
                      onClick={() => navigate(titlePath(pick.item.source, pick.item.mediaType, pick.item.sourceId))}
                    />
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </Stack>
    </Stack>
  );
}
