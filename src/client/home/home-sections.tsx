import { Accordion, Artwork, Badge, Button, Card, Grid, Sparkline, Stack, StatTile, Text } from '@juninmd/sonido';
import type { KeyboardEvent, ReactNode } from 'react';
import { addonPath } from '../addons/addon-links.ts';
import type { CalendarEntryDto, CatalogSource } from '../api/index.ts';
import type { AddonDto } from '../api/stremio.ts';
import { navigate } from '../app/router.ts';
import type { YearStrip } from '../stats/insights.ts';
import { Icon } from '../ui/icon.tsx';
import type { IconName } from '../ui/icons.ts';
import { titlePath } from '../ui/title-link.ts';
import type { HomeKpi, SourceRow } from './home-status.ts';

/** Enter ativa um cartão com role="link" (o clique já vem do Card). */
const enterKey = (go: () => void) => (e: KeyboardEvent) => {
  if (e.key === 'Enter') go();
};

export function SectionHead({
  icon,
  title,
  link,
  children,
}: {
  icon: IconName;
  title: string;
  link?: { href: string; label: string };
  children?: ReactNode;
}) {
  return (
    <Stack direction="row" align="center" justify="between" gap="sm" wrap>
      <Text as="h2" size="lg" weight="strong">
        <Icon name={icon} size="sm" /> {title}
      </Text>
      {children}
      {link && (
        <Button variant="link" href={link.href} iconEnd={<Icon name="forward" size="sm" />}>
          {link.label}
        </Button>
      )}
    </Stack>
  );
}

/** Faixa de números do dia e saúde das fontes: o que fazer agora e o que falta ligar, sem sair do início. */
export function HomeStatus({ kpis, rows }: { kpis: HomeKpi[]; rows: SourceRow[] }) {
  return (
    <Stack gap="md">
      <Grid min="200px" gap="md">
        {kpis.map((k) => (
          <StatTile key={k.label} label={k.label} value={k.value} hint={k.hint} />
        ))}
      </Grid>
      <Accordion
        headingAs="h2"
        items={[
          {
            key: 'sources',
            title: `${rows.filter((r) => r.ok).length} de ${rows.length} recursos ligados`,
            content: (
              <Stack as="ul" gap="xs">
                {rows.map((r) => (
                  <Stack as="li" key={r.label} direction="row" align="center" justify="between" gap="sm" wrap>
                    <Stack direction="row" align="center" gap="xs">
                      <Badge tone={r.ok ? 'success' : 'neutral'} dot />
                      <Text>{r.label}</Text>
                    </Stack>
                    <Text as="small" tone="dim" size="sm">
                      {r.detail}
                    </Text>
                  </Stack>
                ))}
              </Stack>
            ),
          },
        ]}
      />
    </Stack>
  );
}

/** Faixa "Seu ano": três números e as conclusões por mês, levando às estatísticas. */
export function HomeYearStrip({ strip }: { strip: YearStrip }) {
  const go = () => navigate('/stats');
  return (
    <Card
      interactive
      padding="md"
      role="link"
      tabIndex={0}
      onClick={go}
      onKeyDown={enterKey(go)}
    >
      <Stack direction="row" gap="lg" align="center" justify="between" wrap>
        <Stack gap="sm">
        <Text weight="strong">
          <Icon name="chart" size="sm" /> Seu ano em {strip.year}
        </Text>
        <Stack direction="row" gap="lg" wrap>
          {strip.items.map((item) => (
            <Stack key={item.label} gap="xs">
              <Text as="strong" size="lg" numeric>
                {item.value}
              </Text>
              <Text tone="dim" size="sm">
                {item.label}
              </Text>
            </Stack>
          ))}
        </Stack>
        <Text tone="accent" size="sm">
          Ver estatísticas <Icon name="forward" size="sm" />
        </Text>
        </Stack>
        <div className="w-full max-w-sm min-w-48 flex-1">
          <Sparkline data={strip.months} area fluid />
        </div>
      </Stack>
    </Card>
  );
}

const entryLine = (e: CalendarEntryDto): string =>
  e.kind === 'episode'
    ? `T${e.seasonNumber} · Ep ${e.episodeNumber}${e.episodeName ? `: ${e.episodeName}` : ''}`
    : 'estreia do filme';

/** "Hoje e amanhã": lançamentos dos dois dias; cada linha leva à página do título. */
export function HomeUpcoming({ entries, todayIso }: { entries: CalendarEntryDto[]; todayIso: string }) {
  return (
    <Stack gap="sm">
      {entries.map((e) => {
        const go = () =>
          navigate(
            titlePath(e.titleSource as CatalogSource, e.titleSource === 'archive' ? '_' : e.mediaType, e.titleSourceId),
          );
        return (
          <Card
            key={`${e.titleSource}:${e.titleSourceId}:${e.date}:${e.seasonNumber}:${e.episodeNumber}`}
            interactive
            padding="sm"
            role="link"
            tabIndex={0}
            onClick={go}
            onKeyDown={enterKey(go)}
          >
            <Stack direction="row" align="center" gap="md">
              <Artwork title={e.titleName} src={e.posterUrl ?? undefined} ratio="poster" />
              <Stack gap="xs" style={{ flex: 1, minWidth: 0 }}>
                <Text weight="strong" truncate>
                  {e.titleName}
                </Text>
                <Text tone="dim" size="sm">
                  {entryLine(e)}
                </Text>
              </Stack>
              <Text tone="dim" size="sm">
                {e.date === todayIso ? 'Hoje' : 'Amanhã'}
              </Text>
            </Stack>
          </Card>
        );
      })}
    </Stack>
  );
}

/** Addon instalado: atalho para o catálogo/streams dele. */
export function AddonTile({ addon }: { addon: AddonDto }) {
  const go = () => navigate(addonPath(addon.id));
  return (
    <Card
      interactive
      padding="sm"
      role="link"
      tabIndex={0}
      aria-label={addon.name}
      onClick={go}
      onKeyDown={enterKey(go)}
    >
      <Stack gap="xs" align="start">
        <span aria-hidden="true">
          {/* O logo vem do servidor do addon: não envia o referrer. */}
          {addon.logo ? (
            <Artwork ratio="square" title={addon.name} src={addon.logo} referrerPolicy="no-referrer" />
          ) : (
            <Icon name="puzzle" />
          )}
        </span>
        <Text weight="strong" truncate>
          {addon.name}
        </Text>
        <Text tone="dim" size="sm">
          {addon.catalogs.length > 0 ? `${addon.catalogs.length} catálogo(s)` : addon.host}
        </Text>
      </Stack>
    </Card>
  );
}
