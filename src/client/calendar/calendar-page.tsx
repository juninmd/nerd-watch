import { Button, EmptyState, Grid, PageHeader, Section, Skeleton, Stack, SubTabs, WeekStrip } from '@juninmd/sonido';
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
import { navigate } from '../app/router.ts';
import { showToast } from '../app/state.ts';
import { useAbortable } from '../app/use-abortable.ts';
import { Icon } from '../ui/icon.tsx';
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
const ORIGIN_CHIPS: Array<{ key: OriginFilter; label: string }> = [
  { key: 'serie', label: 'Séries' },
  { key: 'filme', label: 'Filmes' },
  { key: 'anime', label: 'Animes' },
];
const WHERE_CHIPS: Array<{ key: WhereFilter; label: string }> = [
  { key: 'stream', label: 'Streaming' },
  { key: 'cinema', label: 'Cinema' },
];

type Data = { entries: CalendarEntryDto[]; discover: AgendaEntry[]; failed: string[] } | 'loading' | 'error';

/** Copia o feed .ics (sempre o padrão de 60 dias, para a assinatura não mudar com o filtro da tela). */
const subscribe = async () => {
  const url = new URL('/api/calendar.ics', location.origin).href;
  try {
    await navigator.clipboard.writeText(url);
    showToast('Link copiado: cole no seu app de calendário');
  } catch {
    // Sem permissão de área de transferência, o link aparece no aviso para copiar à mão.
    showToast(url);
  }
};

export function CalendarPage() {
  const [days, setDays] = useState<Range>('30');
  const [dayFilter, setDayFilter] = useState<string | null>(null);
  const [data, setData] = useState<Data>('loading');
  const [origin, setOrigin] = useState<OriginFilter | null>(null);
  const [where, setWhere] = useState<WhereFilter | null>(null);
  const [infos, setInfos] = useState<ReadonlyMap<string, CalendarInfoDto>>(new Map());
  const [allDiscover, setAllDiscover] = useState(false);
  const { signal, reload } = useAbortable();

  useEffect(() => {
    setData('loading');
    // A faixa da semana precisa de pelo menos 7 dias, mesmo que o intervalo escolhido seja menor.
    const span = Math.max(Number(days), 7);
    const discoverP = getCalendarDiscover(span, signal).catch(() => ({
      entries: [] as AgendaEntry[],
      failed: ['serviço de lançamentos'],
    }));
    getCalendar(span, signal)
      .then(async (res) => {
        const d = await discoverP;
        if (signal.aborted) return;
        for (const e of d.entries) if (e.info) seedInfo(e, e.info);
        // Estreias para descobrir respeitam os gêneros escondidos em Ajustes; a sua lista nunca some.
        const rules = readHideRules();
        setData({ entries: res.entries, discover: d.entries.filter((e) => !hasHiddenGenre(e.info?.genres, rules)), failed: d.failed });
      })
      .catch((err: unknown) => {
        if (!isAbortError(err) && !signal.aborted) setData('error');
      });
  }, [days, signal]);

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
      <PageHeader
        title="Agenda"
        titleAs="h1"
        variant="plain"
        description="Próximos episódios e estreias dos títulos que você acompanha, mais as grandes estreias da semana para descobrir."
      />
      <Stack gap="lg">
        {/* Sempre montada: durante o carregamento fica sem contagem e inerte, mas com a mesma altura, sem pulo. */}
        <div inert={data === 'loading'}>
          <WeekStrip
            className="week-strip"
            label="Próximos 7 dias"
            counts={typeof data === 'object' ? countByDay([...data.entries, ...data.discover]) : {}}
            value={dayFilter}
            onChange={setDayFilter}
            dayLabel={(d) => `${d.isToday ? 'hoje, ' : ''}${dayLabel(d.iso)}: ${d.count} lançamento(s)`}
          />
        </div>

        <Stack direction="row" gap="md" align="center" justify="between">
          <Stack direction="row" gap="md" align="center">
            {/* Escolha única entre poucas opções: controle segmentado, não uma fileira de botões soltos. */}
            <SubTabs label="Janela de dias" items={RANGES} value={days} onChange={setDays} />
            <SubTabs
              label="Filtrar por tipo"
              items={[{ key: 'all', label: 'Tudo' }, ...ORIGIN_CHIPS]}
              value={origin ?? 'all'}
              onChange={(k) => setOrigin(k === 'all' ? null : k)}
            />
            <SubTabs
              label="Filtrar por onde assistir"
              items={[{ key: 'all', label: 'Qualquer lugar' }, ...WHERE_CHIPS]}
              value={where ?? 'all'}
              onChange={(k) => setWhere(k === 'all' ? null : k)}
            />
          </Stack>
          {/* Ação da tela, não filtro: fica na mesma linha dos controles, à direita no desktop. */}
          <Button variant="ghost" size="sm" onClick={subscribe}>
            Assinar no calendário
          </Button>
        </Stack>
      </Stack>
    </>
  );

  if (data === 'loading')
    return (
      <>
        {head}
        <Skeleton label="Carregando agenda…" rows={4} media />
      </>
    );
  if (data === 'error')
    return (
      <>
        {head}
        <RetryState title="Não foi possível carregar a agenda" onRetry={reload} />
      </>
    );

  const horizon = localIsoDate(addDays(new Date(), Number(days)));
  const passes = (e: AgendaEntry): boolean => {
    const info = infoOf(e);
    if (origin && originOf(e, info) !== origin) return false;
    return !where || info?.where === where;
  };
  const inWindow = (e: AgendaEntry) => (dayFilter ? e.date === dayFilter : e.date <= horizon);
  const shown = data.entries.filter((e) => inWindow(e) && passes(e));
  const found = data.discover.filter(
    (e) =>
      inWindow(e) &&
      passes(e) &&
      !shown.some((s) => s.titleSource === e.titleSource && s.titleSourceId === e.titleSourceId && s.date === e.date),
  );
  const warn = data.failed.length > 0 && <EmptyState title={`Fontes indisponíveis agora: ${data.failed.join(', ')}`} />;

  if (shown.length === 0 && found.length === 0) {
    return (
      <>
        {head}
        {dayFilter ? (
          <EmptyState
            title={`Nada previsto para ${dayLabel(dayFilter)}`}
            action={
              <Button variant="ghost" size="sm" onClick={() => setDayFilter(null)}>
                Ver todos os dias
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<Icon name="inbox" />}
            title={`Nada previsto nos próximos ${days} dias`}
            description={
              <>
                Acompanhe algo em <a href="#/library">Biblioteca</a>
              </>
            }
          />
        )}
        {warn}
      </>
    );
  }

  const groups = (list: AgendaEntry[], level: 2 | 3) =>
    Array.from(groupByDay(list).entries()).map(([date, items]) => (
      <Section key={date} title={dayLabel(date)} level={level}>
        {/* Cartões com e sem sinopse dividem a linha: cada um tem a altura do próprio conteúdo, sem área em branco. */}
        <Grid min="26rem" gap="md" align="start">
          {items.map((e) => (
            <CalendarCard
              key={`${entryKey(e)}:${e.date}:${e.seasonNumber}:${e.episodeNumber}`}
              entry={e}
              info={infoOf(e)}
              onInfo={onInfo}
              onOpen={openDetail}
            />
          ))}
        </Grid>
      </Section>
    ));

  const spot = [...shown, ...found].find((e) => infoOf(e)?.backdropUrl);
  const spotInfo = spot ? infoOf(spot) : null;
  const discoverShown = allDiscover ? found : found.slice(0, DISCOVER_PREVIEW);
  const hiddenDiscover = found.length - discoverShown.length;
  return (
    <>
      {head}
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
      {warn}
    </>
  );
}
