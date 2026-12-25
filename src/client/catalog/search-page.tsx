import { Alert, Button, EmptyState, Kbd, OmniSearch, Section, Skeleton, Stack, SubTabs, Text } from '@juninmd/sonido';
import { useCallback, useEffect, useState } from 'react';
import { SEARCH_SOURCES, searchSource, type SearchSource, suggestTitles } from '../api/catalog.ts';
import { isAbortError } from '../api/http.ts';
import { searchTvmazePeople, type TvmazePerson } from '../api/index.ts';
import { navigate } from '../app/router.ts';
import { paletteKeyLabel } from '../app/shortcut-keys.ts';
import { useAbortable } from '../app/use-abortable.ts';
import { SearchShelves } from '../addons/search-shelves.tsx';
import { Icon } from '../ui/icon.tsx';
import { PageHead } from '../ui/page-head.tsx';
import { RetryState } from '../ui/retry-state.tsx';
import { countByKind, filterByKind, rankByMatch, SEARCH_KINDS, type SearchKind } from './search-filter.ts';
import { readRecent, rememberSearch } from './search-history.ts';
import { DidYouMean } from './did-you-mean.tsx';
import { addPart, mergedResponse, SOURCE_LABEL, type SearchProgress, startProgress } from './search-progress.ts';
import { AddonHitCard, ResultCard } from './search-results.tsx';
import { PersonCard } from './tvmaze-sections.tsx';

const SUGGEST_DEBOUNCE_MS = 250;

/** Cada fonte responde no seu tempo: a grade cresce conforme chegam, sem esperar a mais lenta. */
function useProgressiveSearch(query: string): { progress: SearchProgress; retry: () => void } {
  const { signal } = useAbortable(query);
  const [p, setP] = useState(startProgress);
  const load = useCallback((sources: readonly SearchSource[]) => {
    for (const source of sources) {
      searchSource(query, source, signal)
        .then((res) => !signal.aborted && setP((cur) => addPart(cur, source, res)))
        .catch((err: unknown) => {
          if (!signal.aborted && !isAbortError(err)) setP((cur) => addPart(cur, source, null));
        });
    }
  }, [query, signal]);

  useEffect(() => {
    setP(startProgress());
    load(SEARCH_SOURCES);
  }, [load]);

  const retry = () => {
    if (p.pending.length > 0) return;
    setP({ ...p, pending: p.failed, failed: [] });
    load(p.failed);
  };
  return { progress: p, retry };
}

/** Pessoas (elenco e equipe) da TVmaze: busca paralela e opcional, falha não atrapalha os títulos. */
function People({ query }: { query: string }) {
  const [people, setPeople] = useState<TvmazePerson[]>([]);
  const { signal } = useAbortable(query);
  useEffect(() => {
    // A consulta mudou: o elenco anterior não pode continuar embaixo do termo novo enquanto a nova busca não chega.
    setPeople([]);
    searchTvmazePeople(query, signal)
      .then(({ results }) => !signal.aborted && setPeople(results.slice(0, 12)))
      .catch(() => undefined);
  }, [query, signal]);
  if (people.length === 0) return null;
  return (
    <Section title="Pessoas">
      <div className="poster-grid">
        {people.map((p) => (
          <PersonCard key={p.id} person={p} line1={p.country} line2={p.birthday ? p.birthday.slice(0, 4) : null} />
        ))}
      </div>
    </Section>
  );
}

function Results({ query }: { query: string }) {
  const { progress, retry } = useProgressiveSearch(query);
  // Filtro por tipo no cliente (padrão de "Descobrir" de apps de streaming): sem nova chamada à API.
  const [kind, setKind] = useState<SearchKind>('all');
  const data = mergedResponse(progress);
  const waiting = progress.pending.length > 0;
  const empty = data.results.length === 0 && (data.addonResults ?? []).length === 0;
  if (!waiting && empty && progress.failed.length === SEARCH_SOURCES.length) {
    return <RetryState title="Falha na busca" description="Nenhuma das fontes respondeu." onRetry={retry} />;
  }
  if (waiting && empty) {
    // Cada Skeleton do Sonido anuncia "status": um anúncio só, e os esqueletos ficam fora da árvore de acessibilidade.
    return (
      <>
        <p role="status" className="sn-visually-hidden">
          Buscando…
        </p>
        <div className="poster-grid" aria-hidden="true">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} media rows={2} label="Buscando…" />
          ))}
        </div>
      </>
    );
  }
  const addonHits = data.addonResults ?? [];
  // Sem chave da TMDB, filmes e séries do catálogo geral não entram na busca; dizer isso evita
  // a impressão de que "a busca não acha nada" quando só falta configurar a credencial.
  const tmdbOff = data.tmdbEnabled === false && (
    <Text as="p" tone="dim" size="sm" id="tmdb-off-hint">
      TMDB sem chave: filmes e séries do catálogo geral não aparecem na busca.{' '}
      <a href="#/credentials">Configure a TMDB_API_KEY</a> para pôsteres, trailers e streams por IMDb.
    </Text>
  );
  const kidsNote = data.kids && (
    <Text as="p" tone="dim" size="sm">
      Perfil infantil: a busca mostra só títulos de família e infantis.
    </Text>
  );
  const status = waiting ? (
    <Text as="p" tone="dim" size="sm" aria-live="polite">
      Ainda buscando em {progress.pending.map((x) => SOURCE_LABEL[x]).join(', ')}…
    </Text>
  ) : progress.failed.length > 0 ? (
    <Alert
      tone="warning"
      title="Algumas fontes não responderam"
      action={<Button variant="ghost" size="sm" onClick={retry}>Tentar de novo</Button>}
    >
      {progress.failed.map((x) => SOURCE_LABEL[x]).join(', ')}
    </Alert>
  ) : null;
  if (empty) {
    return (
      <>
        {kidsNote}
        {tmdbOff}
        {status ?? (
          <EmptyState
            icon={<Icon name="search" />}
            title={`Nada encontrado para "${query}"`}
            description="Confira a grafia ou tente o nome original do título"
            action={<DidYouMean query={query} />}
          />
        )}
        {status && !waiting && <DidYouMean query={query} />}
      </>
    );
  }
  const counts = countByKind(data.results, addonHits.length);
  const shown = filterByKind(rankByMatch(data.results, query), kind);
  const addonShown = kind === 'all' || kind === 'addon' ? addonHits : [];
  return (
    <>
      {kidsNote}
      {tmdbOff}
      {status}
      <SubTabs
        className="chip-row"
        label="Tipo de resultado"
        items={SEARCH_KINDS.filter((k) => k.id === 'all' || counts[k.id] > 0).map((k) => ({
          key: k.id,
          label: k.label,
          badge: counts[k.id],
        }))}
        value={kind}
        onChange={setKind}
      />
      <div className="poster-grid">
        {shown.map((r) => (
          <ResultCard key={`${r.source}:${r.sourceId}`} r={r} />
        ))}
        {addonShown.map((r) => (
          <AddonHitCard key={`${r.addonId}:${r.type}:${r.id}`} r={r} />
        ))}
      </div>
    </>
  );
}

/** Busca no catálogo inteiro (TMDB, TVmaze, AniList, Internet Archive, addons). A consulta mora na URL (`?q=`). */
export function SearchPage({ query }: { query: string }) {
  const [text, setText] = useState(query);
  const [recent, setRecent] = useState(readRecent);
  const [titles, setTitles] = useState<string[]>([]);
  const typed = text.trim();
  const { signal } = useAbortable(`${typed}\n${query}`);
  // Títulos sugeridos enquanto digita (debounce); campo vazio mostra as buscas recentes.
  useEffect(() => {
    if (typed.length < 2 || typed === query) {
      setTitles([]);
      return;
    }
    const t = setTimeout(() => {
      suggestTitles(typed, signal)
        .then((list) => !signal.aborted && setTitles(list.map((x) => x.title)))
        .catch(() => !signal.aborted && setTitles([]));
    }, SUGGEST_DEBOUNCE_MS);
    // A consulta anterior já foi abortada pelo novo sinal; aqui basta derrubar o debounce pendente.
    return () => {
      clearTimeout(t);
    };
  }, [typed, query, signal]);
  // Toda busca aberta conta como recente, venha do campo, da paleta (Ctrl K) ou de um link.
  useEffect(() => {
    if (query.trim()) setRecent(rememberSearch(query));
  }, [query]);
  const go = (value: string) => {
    const q = value.trim();
    setText(q);
    navigate(`/search${q ? `?q=${encodeURIComponent(q)}` : ''}`);
  };
  const showRecent = typed.length === 0;
  return (
    <Stack gap="lg">
      <PageHead
        title="Buscar"
        description="Filmes, séries, novelas, animes, domínio público e os catálogos dos seus addons, tudo de uma vez."
      />
      <OmniSearch
        value={text}
        onChange={setText}
        label="Buscar no catálogo"
        placeholder="Nome do filme, série ou novela"
        onSubmit={go}
        onClear={() => setText('')}
        suggestions={showRecent ? recent : titles}
        suggestionsTitle={showRecent ? 'Buscas recentes' : 'Títulos'}
        onPickSuggestion={go}
        hint="Enter busca; setas escolhem uma sugestão"
        shortcut={false}
      />
      {query ? (
        <>
          <Results key={query} query={query} />
          <People query={query} />
        </>
      ) : (
        <>
          <EmptyState
            icon={<Icon name="search" />}
            title="Digite o nome de um título acima"
            description={
              <>
                Ou use <Kbd>{paletteKeyLabel(navigator.platform)}</Kbd> de qualquer tela
              </>
            }
          />
          <SearchShelves />
        </>
      )}
    </Stack>
  );
}
