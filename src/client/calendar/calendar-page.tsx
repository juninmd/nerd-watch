import { Button, EmptyState, Section, Select, Skeleton, Stack, SubTabs, WeekStrip } from '@juninmd/sonido';
import { useCallback, useEffect, useState } from 'react';
import {
  type CalendarEntryDto,
  type CalendarInfoDto,
  type CatalogSource,
  getCalendar,
  getCalendarDiscover,
} from '../api/index.ts';
import { isAbortError } from '../api/http.ts';
import { hasHiddenGenre, readHideRules } from '../app/hide-rules.ts';
import { DEFAULT_PROFILE, readProfile } from '../app/profile.ts';
import { navigate } from '../app/router.ts';
import { showToast } from '../app/state.ts';
import { useAbortable } from '../app/use-abortable.ts';
import { FilterPopover } from '../ui/filter-popover.tsx';
import { Icon } from '../ui/icon.tsx';
import { PageHead } from '../ui/page-head.tsx';
import { RetryState } from '../ui/retry-state.tsx';
import { addDays, countByDay, localIsoDate } from '../ui/time-format.ts';
import { titlePath } from '../ui/title-link.ts';
import { CalendarCard, CalendarSpotlight } from './calendar-card.tsx';
import { openCalendarDetail } from './calendar-detail.tsx';
import { loadInfo, seedInfo } from './calendar-info.ts';
import { type AgendaEntry, dayLabel, entryKey, groupByDay, originOf } from './calendar-model.ts';

type Range = '7' | '14' | '30' | '60';
const RANGES: Array<{ key: Range; label: string }> = (['7', '14', '30', '60'] as const).map((r) => ({
  key: r,
  label: `${r} dias`,
}));
/** Estreias para descobrir: o Archive devolve dezenas; a agenda mostra um recorte e deixa expandir. */
const DISCOVER_PREVIEW = 8;
type OriginFilter = 'serie' | 'filme' | 'anime';
type WhereFilter = 'stream' | 'cinema';
const ORIGIN_OPTIONS: Array<{ value: OriginFilter; label: string }> = [
  { value: 'serie', label: 'Séries' },
  { value: 'filme', label: 'Filmes' },
  { value: 'anime', label: 'Animes' },
];
const WHERE_OPTIONS: Array<{ value: WhereFilter; label: string }> = [
  { value: 'stream', label: 'Streaming' },
  { value: 'cinema', label: 'Cinema' },
];

type Discovery = { entries: AgendaEntry[]; failed: string[] };

/** Copia o feed .ics (sempre o padrão de 60 dias, para a assinatura não mudar com o filtro da tela). */
const subscribe = async () => {
  const url = new URL('/api/calendar.ics', location.origin);
  // Cada perfil assina a própria agenda: o app de calendário não manda o cabeçalho do perfil, então vai no link.
  const profile = readProfile({ getItem: (k) => localStorage.getItem(k) });
  if (profile !== DEFAULT_PROFILE) url.searchParams.set('profile', profile);
  try {
    await navigator.clipboard.writeText(url.href);
    showToast('Link copiado: cole no seu app de calendário');
  } catch {
    // Sem permissão de área de transferência, o link aparece no aviso para copiar à mão.
    showToast(url.href);
  }
};

export function CalendarPage() {
  const [days, setDays] = useState<Range>('30');
  const [dayFilter, setDayFilter] = useState<string | null>(null);
  const [local, setLocal] = useState<CalendarEntryDto[] | 'loading' | 'error'>('loading');
  const [discovery, setDiscovery] = useState<Discovery | 'loading' | 'error'>('loading');
  const [origin, setOrigin] = useState<OriginFilter | null>(null);
  const [where, setWhere] = useState<WhereFilter | null>(null);
  const [infos, setInfos] = useState<ReadonlyMap<string, CalendarInfoDto>>(new Map());
  const [allDiscover, setAllDiscover] = useState(false);
  const { signal, reload } = useAbortable(days);
  const { signal: discoverySignal, reload: reloadDiscovery } = useAbortable(days);

  useEffect(() => {
    setLocal('loading');
    getCalendar(Number(days), signal)
      .then(({ entries }) => {
        if (!signal.aborted) setLocal(entries);
      })
      .catch((err: unknown) => {
        if (!isAbortError(err) && !signal.aborted) setLocal('error');
      });
  }, [days, signal]);

  useEffect(() => {
    setDiscovery('loading');
    getCalendarDiscover(Number(days), discoverySignal)
      .then(({ entries, failed }) => {
        if (discoverySignal.aborted) return;
        for (const entry of entries) if (entry.info) seedInfo(entry, entry.info);
        // Ocultar um gênero afeta as sugestões, preservando os títulos acompanhados.
        const rules = readHideRules();
        setDiscovery({ entries: entries.filter((entry) => !hasHiddenGenre(entry.info?.genres, rules)), failed });
      })
      .catch((err: unknown) => {
        if (!isAbortError(err) && !discoverySignal.aborted) setDiscovery('error');
      });
  }, [days, discoverySignal]);

  const entries = typeof local === 'object' ? local : [];
  const suggestions = typeof discovery === 'object' ? discovery.entries : [];

  const infoOf = (e: AgendaEntry): CalendarInfoDto | null => e.info ?? infos.get(entryKey(e)) ?? null;
  const onInfo = useCallback(
    (e: AgendaEntry, info: CalendarInfoDto) => setInfos((prev) => new Map(prev).set(entryKey(e), info)),
    [],
  );

  const openDetail = async (e: AgendaEntry) => {
    const info = infoOf(e) ?? (await loadInfo(e));
    if (signal.aborted) return;
    if (info) onInfo(e, info);
    openCalendarDetail(e, info, () =>
      navigate(
        titlePath(e.titleSource as CatalogSource, e.titleSource === 'archive' ? '_' : e.mediaType, e.titleSourceId),
      ),
    );
  };

  const head = (
    <>
      <PageHead
        title="Agenda"
        description="Próximos episódios e estreias dos títulos que você acompanha, mais as grandes estreias da semana para descobrir."
        actions={
          <Button variant="ghost" size="sm" onClick={subscribe}>
            Assinar no calendário
          </Button>
        }
      />
      <Stack gap="lg">
        <div inert={local === 'loading' && discovery === 'loading'}>
          <WeekStrip
            label="Próximos 7 dias"
            counts={countByDay([...entries, ...suggestions])}
            value={dayFilter}
            onChange={setDayFilter}
            dayLabel={(d) => `${d.isToday ? 'hoje, ' : ''}${dayLabel(d.iso)}: ${d.count} lançamento(s)`}
          />
        </div>

        <div className="toolbar">
          <SubTabs label="Janela de dias" items={RANGES} value={days} onChange={(range) => {
            setDays(range);
            setAllDiscover(false);
          }} />
          <FilterPopover active={Number(origin !== null) + Number(where !== null)}>
            <Select
              label="Tipo"
              options={[{ value: 'all', label: 'Tudo' }, ...ORIGIN_OPTIONS]}
              value={origin ?? 'all'}
              onChange={(k) => setOrigin(k === 'all' ? null : (k as OriginFilter))}
            />
            <Select
              label="Onde assistir"
              options={[{ value: 'all', label: 'Qualquer lugar' }, ...WHERE_OPTIONS]}
              value={where ?? 'all'}
              onChange={(k) => setWhere(k === 'all' ? null : (k as WhereFilter))}
            />
          </FilterPopover>
        </div>
      </Stack>
    </>
  );

  const horizon = localIsoDate(addDays(new Date(), Number(days)));
  const passes = (e: AgendaEntry): boolean => {
    const info = infoOf(e);
    if (origin && originOf(e, info) !== origin) return false;
    return !where || info?.where === where;
  };
  const inWindow = (e: AgendaEntry) => (dayFilter ? e.date === dayFilter : e.date <= horizon);
  const shown = entries.filter((e) => inWindow(e) && passes(e));
  const found = suggestions.filter(
    (e) =>
      inWindow(e) &&
      passes(e) &&
      !shown.some((s) => s.titleSource === e.titleSource && s.titleSourceId === e.titleSourceId && s.date === e.date),
  );
  const unavailable = typeof discovery === 'object' ? discovery.failed : [];
  const isFiltered = dayFilter !== null || origin !== null || where !== null;
  const clearFilters = () => {
    setDayFilter(null);
    setOrigin(null);
    setWhere(null);
  };
  const empty = typeof local === 'object' && typeof discovery === 'object' && !unavailable.length &&
    !shown.length && !found.length && (
      <EmptyState
        icon={<Icon name="inbox" />}
        title={isFiltered ? 'Nenhum lançamento corresponde aos filtros' : `Nada previsto nos próximos ${days} dias`}
        description={isFiltered ? undefined : <>Acompanhe algo em <a href="#/library">Biblioteca</a></>}
        action={isFiltered && <Button variant="ghost" size="sm" onClick={clearFilters}>Limpar filtros</Button>}
      />
    );

  const groups = (list: AgendaEntry[], level: 2 | 3) =>
    Array.from(groupByDay(list).entries()).map(([date, items]) => (
      <Section key={date} title={dayLabel(date)} level={level}>
        <div className="agenda-grid">
          {items.map((e) => (
            <CalendarCard
              key={`${entryKey(e)}:${e.date}:${e.seasonNumber}:${e.episodeNumber}`}
              entry={e}
              info={infoOf(e)}
              onInfo={onInfo}
              onOpen={openDetail}
            />
          ))}
        </div>
      </Section>
    ));

  const spot = [...shown, ...found].find((e) => infoOf(e)?.backdropUrl);
  const spotInfo = spot ? infoOf(spot) : null;
  const discoverShown = allDiscover ? found : found.slice(0, DISCOVER_PREVIEW);
  const hiddenDiscover = found.length - discoverShown.length;
  return (
    <>
      {head}
      {local === 'loading' && <Skeleton label="Carregando seus lançamentos…" rows={4} media />}
      {local === 'error' && <RetryState title="Não foi possível carregar seus lançamentos" onRetry={reload} />}
      {empty}
      {spot && spotInfo && <CalendarSpotlight entry={spot} info={spotInfo} onOpen={() => void openDetail(spot)} />}
      {groups(shown, 2)}
      {found.length > 0 && (
        <Section title="Estreias para descobrir">
          {groups(discoverShown, 3)}
          {hiddenDiscover > 0 && (
            <Stack direction="row" justify="center">
              <Button variant="secondary" size="sm" onClick={() => setAllDiscover(true)}>
                Mostrar mais {hiddenDiscover} estreia{hiddenDiscover === 1 ? '' : 's'}
              </Button>
            </Stack>
          )}
        </Section>
      )}
      {discovery === 'loading' && <Skeleton label="Carregando estreias para descobrir…" rows={2} />}
      {(discovery === 'error' || unavailable.length > 0) && (
        <RetryState
          title={unavailable.length ? `Fontes indisponíveis agora: ${unavailable.join(', ')}` : 'Não foi possível carregar as estreias'}
          onRetry={reloadDiscovery}
        />
      )}
    </>
  );
}
