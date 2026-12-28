import { Accordion, Artwork, Badge, Button, Card, Stack, Text } from '@juninmd/sonido';
import { addonPath } from '../addons/addon-links.ts';
import type { CalendarEntryDto, CatalogSource } from '../api/index.ts';
import type { AddonDto } from '../api/stremio.ts';
import { navigate } from '../app/router.ts';
import type { YearStrip } from '../stats/insights.ts';
import { Icon } from '../ui/icon.tsx';
import { pluralize } from '../ui/pluralize.ts';
import { PosterCard } from '../ui/poster-card.tsx';
import { Rail } from '../ui/rail.tsx';
import { StatStrip } from '../ui/stat-strip.tsx';
import { titlePath } from '../ui/title-link.ts';
import type { HomeKpi, SourceRow } from './home-status.ts';
import { episodeLabel } from '../../shared/episode-label.ts';

/** Faixa de números do dia e saúde das fontes: o que fazer agora e o que falta ligar, sem sair do início. */
export function HomeStatus({ kpis, rows }: { kpis: HomeKpi[]; rows: SourceRow[] }) {
  return (
    <Stack gap="md">
      {kpis.length > 0 && <StatStrip items={kpis} />}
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

/** "Seu ano": três números do histórico, levando às estatísticas. */
export function HomeYearStrip({ strip }: { strip: YearStrip }) {
  return (
    <section className="rail">
      <div className="rail__head">
        <h2 className="block-title">Seu ano em {strip.year}</h2>
        <Button variant="link" size="sm" href="#/stats">
          Ver estatísticas
        </Button>
      </div>
      <StatStrip items={strip.items} />
    </section>
  );
}

const entryLine = (e: CalendarEntryDto): string =>
  e.kind === 'episode'
    ? `${episodeLabel(e.seasonNumber, e.episodeNumber)}${e.episodeName ? `: ${e.episodeName}` : ''}`
    : 'estreia do filme';

/** "Hoje e amanhã": lançamentos dos dois dias; cada cartão leva à ficha do título. */
export function HomeUpcoming({ entries, todayIso }: { entries: CalendarEntryDto[]; todayIso: string }) {
  return (
    <Rail title="Hoje e amanhã" action={<Button variant="link" size="sm" href="#/agenda">Ver agenda</Button>}>
      {entries.map((e) => (
        <PosterCard
          key={`${e.titleSource}:${e.titleSourceId}:${e.date}:${e.seasonNumber}:${e.episodeNumber}`}
          title={e.titleName}
          posterUrl={e.posterUrl}
          meta={`${e.date === todayIso ? 'Hoje' : 'Amanhã'} · ${entryLine(e)}`}
          onClick={() =>
            navigate(titlePath(e.titleSource as CatalogSource, e.titleSource === 'archive' ? '_' : e.mediaType, e.titleSourceId))
          }
        />
      ))}
    </Rail>
  );
}

/** Addon instalado: atalho para o catálogo/streams dele. */
export function AddonTile({ addon }: { addon: AddonDto }) {
  return (
    <Card interactive padding="md" href={`#${addonPath(addon.id)}`}>
      <Stack direction="row" gap="md" align="center">
        <span aria-hidden="true" className="grid w-12 shrink-0 place-items-center">
          {/* O logo vem do servidor do addon: não envia o referrer. */}
          {addon.logo ? (
            <Artwork className="w-full" ratio="square" title={addon.name} src={addon.logo} referrerPolicy="no-referrer" />
          ) : (
            <Icon name="puzzle" />
          )}
        </span>
        <Stack gap="xs" align="stretch">
          <Text weight="strong" truncate>
            {addon.name}
          </Text>
          <Text tone="dim" size="sm" truncate>
            {addon.catalogs.length > 0 ? pluralize(addon.catalogs.length, 'catálogo', 'catálogos') : addon.host}
          </Text>
        </Stack>
      </Stack>
    </Card>
  );
}
