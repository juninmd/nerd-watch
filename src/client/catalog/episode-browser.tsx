import { Button, EmptyState, SearchField, Select, Skeleton, Switch } from '@juninmd/sonido';
import { useEffect, useRef, useState } from 'react';
import type { StreamsQueryResolver } from '../addons/episode-streams.ts';
import type { EpisodeMarker } from '../library/episode-progress.ts';
import { FilterPopover } from '../ui/filter-popover.tsx';
import { Icon } from '../ui/icon.tsx';
import { RetryState } from '../ui/retry-state.tsx';
import { EpisodeCard } from './episode-card.tsx';
import {
  type EpisodeSort,
  type EpisodeView,
  episodeState,
  filterEpisodes,
  hidesSpoiler,
  seasonCompletionTarget,
  seasonLabel,
} from './episode-browser-model.ts';
import { openEpisodeModal } from './episode-modal.tsx';

export interface EpisodeBrowserProps {
  seriesTitle: string;
  seasons: Array<{ number: number; name: string; count: number }>;
  /** Temporada aberta; quem chama guarda: ela também busca a nota da temporada. */
  season: number;
  onSeasonChange: (season: number) => void;
  /** Carrega uma temporada (TMDB busca sob demanda; TVmaze já tem tudo). */
  load: (season: number) => Promise<EpisodeView[]>;
  /** Mudou = recarrega a temporada aberta (ex.: chegaram notas por episódio). */
  loadKey?: string;
  marker: EpisodeMarker | null;
  streams: (ep: EpisodeView) => ReturnType<StreamsQueryResolver>;
  onMark?: (ep: EpisodeView) => Promise<void>;
  playPath?: (ep: EpisodeView) => string;
  /** Linha extra sob as abas (estreia, final, emissora da temporada). */
  seasonNote?: string;
}

const REVEAL_KEY = 'nw.episodes.reveal';
const SORTS: Array<{ value: EpisodeSort; label: string }> = [
  { value: 'number', label: 'Ordem de exibição' },
  { value: 'rating', label: 'Maior nota' },
  { value: 'recent', label: 'Mais recentes primeiro' },
];

const loadReveal = (): boolean => {
  try {
    return localStorage.getItem(REVEAL_KEY) === '1';
  } catch {
    return false;
  }
};
const saveReveal = (v: boolean): void => {
  try {
    localStorage.setItem(REVEAL_KEY, v ? '1' : '0');
  } catch {
    // Preferência só deste navegador.
  }
};

type SeasonLoad = { status: 'loading' } | { status: 'error' } | { status: 'ok'; episodes: EpisodeView[] };

/** A temporada aberta, com descarte de resposta antiga (trocou de aba antes de chegar). */
const useSeason = (load: EpisodeBrowserProps['load'], season: number, loadKey: string): [SeasonLoad, () => void] => {
  const [res, setRes] = useState<SeasonLoad>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const loaded = useRef(season);
  const request = `${season}#${loadKey}#${attempt}`;
  useEffect(() => {
    let live = true;
    // Outra temporada volta ao esqueleto; recarga da mesma (chegaram notas) mantém a lista na tela.
    if (loaded.current !== season) {
      loaded.current = season;
      setRes({ status: 'loading' });
    }
    load(season)
      .then((episodes) => live && setRes({ status: 'ok', episodes }))
      .catch(() => live && setRes({ status: 'error' }));
    return () => {
      live = false;
    };
  }, [request]);
  return [res, () => {
    setRes({ status: 'loading' });
    setAttempt((n) => n + 1);
  }];
};

/** Episódios de uma temporada por vez, com busca, ordem e "só não vistos". Clique abre o modal do episódio. */
export function EpisodeBrowser(props: EpisodeBrowserProps) {
  const { seasons, season, marker, onMark } = props;
  const real = seasons.filter((s) => s.count > 0);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<EpisodeSort>('number');
  const [onlyUnseen, setOnlyUnseen] = useState(false);
  const [reveal, setReveal] = useState(loadReveal);
  const [completing, setCompleting] = useState(false);
  const current = real.some((s) => s.number === season) ? season : (real[0]?.number ?? 1);
  const [res, retrySeason] = useSeason(props.load, current, props.loadKey ?? '');
  // O modal vive fora desta árvore: lê o marcador mais novo por aqui ao repintar depois de marcar.
  const markerRef = useRef(marker);
  markerRef.current = marker;

  if (real.length === 0) return <EmptyState icon={<Icon name="inbox" />} title="Sem episódios listados" />;

  const episodes = res.status === 'ok' ? res.episodes : [];
  const shown = filterEpisodes(episodes, { query, onlyUnseen, sort }, marker);
  const currentSeason = real.find((s) => s.number === current);
  const completion = onMark && res.status === 'ok' ? seasonCompletionTarget(res.episodes, marker) : null;
  const completeSeason = () => {
    if (!completion || !onMark || completing) return;
    setCompleting(true);
    // Sucesso repinta com o marcador novo e some o botão; só a falha precisa reabilitar.
    onMark(completion)
      .catch(() => undefined)
      .finally(() => setCompleting(false));
  };
  const open = (i: number) =>
    openEpisodeModal({
      seriesTitle: props.seriesTitle,
      episodes: shown,
      index: i,
      stateOf: (ep) => episodeState(markerRef.current, ep),
      streams: props.streams,
      onMark,
      playPath: props.playPath,
    });

  return (
    <section className="episodes" aria-label="Episódios">
      <h2 className="sn-visually-hidden">Episódios</h2>
      <div className="toolbar">
        <Select
          label="Temporada"
          options={real.map((s) => ({ value: String(s.number), label: seasonLabel(s, marker) }))}
          value={String(current)}
          onChange={(k) => props.onSeasonChange(Number(k))}
        />
        <SearchField value={query} onChange={setQuery} label="Buscar episódio" placeholder="Nome ou número" autoComplete="off" />
        <FilterPopover active={Number(sort !== 'number') + Number(onlyUnseen)}>
          <Select label="Ordenar episódios" options={SORTS} value={sort} onChange={(v) => setSort(v as EpisodeSort)} />
          <Switch label="Só não vistos" checked={onlyUnseen} onChange={setOnlyUnseen} />
          {marker && (
            <Switch
              label="Mostrar sinopses futuras"
              checked={reveal}
              onChange={(v) => {
                setReveal(v);
                saveReveal(v);
              }}
            />
          )}
        </FilterPopover>
        {completion && (
          <Button
            className="episodes__complete"
            variant="secondary"
            size="sm"
            loading={completing}
            iconStart={<Icon name="check" size="sm" />}
            aria-label={`Marcar todos os episódios de ${currentSeason?.name ?? `Temporada ${current}`} como vistos`}
            onClick={completeSeason}
          >
            Marcar temporada como vista
          </Button>
        )}
      </div>
      {props.seasonNote && <p className="episodes__note">{props.seasonNote}</p>}
      {res.status === 'error' && <RetryState title="Não foi possível carregar os episódios" onRetry={retrySeason} />}
      {res.status === 'ok' && shown.length === 0 && (
        <EmptyState title={episodes.length ? 'Nenhum episódio com esses filtros' : 'Sem episódios listados para esta temporada'} />
      )}
      <div className="episodes__grid" aria-busy={res.status === 'loading' || undefined}>
        {res.status === 'loading' &&
          Array.from({ length: 6 }, (_, i) => <Skeleton key={i} media rows={2} label="Carregando episódios…" />)}
        {shown.map((ep, i) => (
          <EpisodeCard
            key={ep.number}
            ep={ep}
            state={episodeState(marker, ep)}
            onOpen={() => open(i)}
            onMark={onMark ? () => onMark(ep) : undefined}
            spoiler={hidesSpoiler(episodeState(marker, ep), marker, reveal)}
          />
        ))}
      </div>
    </section>
  );
}
