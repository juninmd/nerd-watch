import type { StatsSummary } from '../../server/stats/summary.ts';
import { Card, SegmentedBar, Text } from '@juninmd/sonido';
import { libraryParts } from './insights.ts';
import { backlogView, formatCount, formatHours, plural } from './model.ts';
import { StatLabel } from './stat-label.tsx';
import { NumbersTable } from './stats-figures.tsx';

/** Biblioteca (composição por status e tempo estimado) e a fila "quero ver" com a data prevista de término. */
export function LibraryCards({ s }: { s: StatsSummary }) {
  const lib = s.library;
  const wt = lib.watchTime;
  const b = backlogView(s);
  const parts = libraryParts(s);
  const missing =
    wt.missingTitles > 0 || wt.episodesWithoutRuntime > 0
      ? `${formatCount(wt.missingTitles)} ${plural(wt.missingTitles, 'título', 'títulos')} sem duração e ${formatCount(wt.episodesWithoutRuntime)} ${plural(wt.episodesWithoutRuntime, 'episódio', 'episódios')} sem duração ficaram de fora.`
      : 'Duração completa para todos os assistidos.';
  return (
    <>
      <Card padding="md">
        <StatLabel icon="library">Biblioteca</StatLabel>
        <Text as="p" size="lg" weight="strong">
          {formatCount(lib.total)} <Text tone="dim" weight="medium">{plural(lib.total, 'título', 'títulos')}</Text>
        </Text>
        <SegmentedBar
          label="Composição da biblioteca por status"
          segments={parts}
          format={(n) => `${formatCount(n)} ${plural(n, 'título', 'títulos')}`}
        />
        <Text as="p" size="sm" tone="faint">
          {formatCount(lib.byStatus.watched)} {plural(lib.byStatus.watched, 'assistido', 'assistidos')}, tempo estimado de {formatHours(wt.hours)}. {missing}
        </Text>
        <NumbersTable caption="Biblioteca por status" headers={['Status', 'Títulos']} rows={parts.map((p) => [p.label, String(p.value)])} />
      </Card>
      <Card padding="md">
        <StatLabel icon="bookmark">Fila (quero ver)</StatLabel>
        <Text as="p" size="lg" weight="strong">
          {b.headline}
        </Text>
        <Text as="p" size="sm" tone="faint">
          {b.detail}
        </Text>
      </Card>
    </>
  );
}
