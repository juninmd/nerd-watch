import { useEffect, useState } from 'react';
import { healthSources, type SourceProbeDto } from '../api/health.ts';
import {
  type ArchiveSearchResponse,
  type CalendarEntryDto,
  getCalendar,
  getStats,
  type HealthResponse,
  health,
  type LibraryItemDto,
  listLibrary,
  listUpNext,
  searchArchive,
  type UpNextItemDto,
} from '../api/index.ts';
import type { StatsResponse } from '../api/stats.ts';
import { type SessionOptionDto, listSessionOptions } from '../api/recommendations.ts';
import { type AddonDto, listAddons } from '../api/stremio.ts';
import { getTrending, type TrendingDto } from '../api/trending.ts';
import { useAbortable } from '../app/use-abortable.ts';
import { browserTimeZone } from '../ui/time-format.ts';

const NO_TRENDING: TrendingDto = { period: 'popular', movies: [], shows: [] };

/** A biblioteca, a fila e o acervo chegam no próprio ritmo. Uma falha de integração não vira uma lista vazia. */
export function useHomeData(year: number) {
  const [watching, setWatching] = useState<LibraryItemDto[] | 'loading' | 'error'>('loading');
  const [archive, setArchive] = useState<ArchiveSearchResponse['results'] | 'loading' | 'error'>('loading');
  const [upNext, setUpNext] = useState<UpNextItemDto[] | 'error' | null>(null);
  const [entries, setEntries] = useState<CalendarEntryDto[]>([]);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [addons, setAddons] = useState<AddonDto[]>([]);
  const [healthInfo, setHealthInfo] = useState<HealthResponse | null>(null);
  const [session, setSession] = useState<SessionOptionDto[]>([]);
  // `null` = ainda chegando: o destaque espera, para não trocar de título na frente da pessoa.
  const [trending, setTrending] = useState<TrendingDto | null>(null);
  const [probes, setProbes] = useState<SourceProbeDto[]>([]);
  const { signal: watchingSignal, reload: reloadWatching } = useAbortable();
  const { signal: archiveSignal, reload: reloadArchive } = useAbortable();
  const { signal: queueSignal, reload: reloadQueue } = useAbortable();
  const { signal } = useAbortable(year);

  useEffect(() => {
    setWatching('loading');
    void listLibrary('watching', watchingSignal)
      .then((result) => !watchingSignal.aborted && setWatching(result.items))
      .catch(() => !watchingSignal.aborted && setWatching('error'));
  }, [watchingSignal]);

  useEffect(() => {
    setArchive('loading');
    void searchArchive('', 'all', archiveSignal)
      .then((result) => !archiveSignal.aborted && setArchive(result.results))
      .catch(() => !archiveSignal.aborted && setArchive('error'));
  }, [archiveSignal]);

  useEffect(() => {
    setUpNext(null);
    void listUpNext(12, queueSignal)
      .then((result) => !queueSignal.aborted && setUpNext(result.items))
      .catch(() => !queueSignal.aborted && setUpNext('error'));
  }, [queueSignal]);

  useEffect(() => {
    void getCalendar(2, signal).then((result) => !signal.aborted && setEntries(result.entries)).catch(() => undefined);
    void listAddons(signal).then((result) => !signal.aborted && setAddons(result)).catch(() => undefined);
    void listSessionOptions(signal).then((result) => !signal.aborted && setSession(result.items)).catch(() => undefined);
    void getTrending(signal)
      .then((result) => !signal.aborted && setTrending(result))
      .catch(() => !signal.aborted && setTrending(NO_TRENDING));
    void health(signal).then((result) => !signal.aborted && setHealthInfo(result)).catch(() => undefined);
    void healthSources(signal).then((result) => !signal.aborted && setProbes(result.sources)).catch(() => undefined);
    void getStats({ year, tz: browserTimeZone(), hpd: 1 }, signal)
      .then((result) => !signal.aborted && setStats(result))
      .catch(() => undefined);
  }, [signal, year]);

  return { watching, archive, upNext, entries, stats, addons, session, trending, healthInfo, probes, reloadWatching, reloadArchive, reloadQueue };
}
