import type { StatsSummary } from '../../server/stats/summary.ts';
import { Card, ProgressRing, Stack, Text, TextField } from '@juninmd/sonido';
import { useState } from 'react';
import { localIsoDate } from '../ui/time-format.ts';
import { GOAL_MAX, GOAL_MIN, parseGoal, readGoal, saveGoal } from './goal.ts';
import { goalView } from './insights.ts';
import { plural } from './model.ts';
import { StatLabel } from './stat-label.tsx';

/**
 * Cartão da meta do ano. Sem meta, mostra o campo para definir; com meta, o anel e o ritmo. O campo fica sempre na
 * mesma posição da árvore, então salvar não remonta o input e o foco continua nele.
 */
export function GoalCard({ s }: { s: StatsSummary }) {
  const [goal, setGoal] = useState<number | null>(readGoal);
  const [draft, setDraft] = useState(goal === null ? '' : String(goal));
  const [error, setError] = useState<string | undefined>();

  // Grava ao sair do campo ou no Enter, como o `change` nativo.
  const commit = (): void => {
    const raw = draft.trim();
    const next = raw === '' ? null : parseGoal(raw);
    if (next === null && raw !== '') {
      setError('Use um número inteiro de 1 a 999.');
      return;
    }
    if (next === goal) return;
    saveGoal(next);
    setGoal(next);
  };

  const view = goal === null ? null : goalView(s.period.finished, goal, s.year, localIsoDate(new Date()));
  const percent = view ? Math.min(999, Math.round(view.progress * 100)) : 0;
  return (
    <Card padding="md">
      <StatLabel icon="target">Meta do ano</StatLabel>
      {view === null && (
        <Text as="p" size="sm" tone="faint">
          Defina quantos títulos quer concluir no ano e acompanhe o ritmo. Fica só neste navegador.
        </Text>
      )}
      <Stack direction="row" gap="lg" align="center" wrap>
        {view && goal !== null && (
          <ProgressRing value={view.progress} size={128} thickness={10} label={`${percent}% da meta: ${view.headline} títulos`}>
            <Stack gap="xs" align="center">
              <Text size="lg" weight="strong" numeric>
                {percent}%
              </Text>
              <Text size="xs" tone="dim">
                da meta
              </Text>
            </Stack>
          </ProgressRing>
        )}
        <Stack gap="sm">
          {view && goal !== null && (
            <>
              <Text as="p" size="lg" weight="strong">
                {view.headline} <Text tone="dim" weight="medium">{plural(goal, 'título', 'títulos')}</Text>
              </Text>
              <Text as="p" size="sm" tone="faint">
                {view.detail}
              </Text>
            </>
          )}
          <TextField
            label={`Meta de conclusões em ${s.year}`}
            type="number"
            inputMode="numeric"
            min={GOAL_MIN}
            max={GOAL_MAX}
            step={1}
            placeholder="ex.: 24"
            value={draft}
            error={error}
            onChange={(e) => {
              setDraft(e.target.value);
              setError(undefined);
            }}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit();
            }}
          />
        </Stack>
      </Stack>
    </Card>
  );
}
