import { Checkbox, Grid, Stack, Text } from '@juninmd/sonido';
import type { IptvCategoryDto } from '../api/iptv.ts';
import { IPTV_MAX_ITEMS, selectedCount } from './iptv-model.ts';

interface PickerProps {
  title: string;
  /** Singular e plural do que a categoria contém. */
  noun: [one: string, many: string];
  categories: IptvCategoryDto[];
  picked: ReadonlySet<string>;
  note?: string;
  onToggle(id: string): void;
  onAll(on: boolean): void;
}

const countLabel = (n: number, noun: [string, string]): string => `${n.toLocaleString('pt-BR')} ${n === 1 ? noun[0] : noun[1]}`;

/** Categorias de um tipo (ao vivo ou filmes) com "marcar todas" e a conta do que será importado contra o teto. */
export function IptvPicker({ title, noun, categories, picked, note, onToggle, onAll }: PickerProps) {
  if (categories.length === 0) return null;
  const total = selectedCount(categories, picked);
  const over = total > IPTV_MAX_ITEMS;
  return (
    <Stack gap="sm" role="group" aria-label={title}>
      <Text as="h3" weight="strong">
        {title}
      </Text>
      <Checkbox label={`Todas as categorias (${categories.length})`} checked={picked.size === categories.length} onChange={onAll} />
      <Grid min="15rem" max={3} align="start">
        {categories.map((c) => (
          <Checkbox key={c.id} label={c.name} description={countLabel(c.count, noun)} checked={picked.has(c.id)} onChange={() => onToggle(c.id)} />
        ))}
      </Grid>
      <Text as="p" tone={over ? 'danger' : 'dim'} role={over ? 'alert' : 'status'}>
        Marcados: {countLabel(total, noun)}
        {over ? `: o limite por canal é ${IPTV_MAX_ITEMS.toLocaleString('pt-BR')}, desmarque categorias` : ''}
      </Text>
      {note && (
        <Text as="p" tone="dim">
          {note}
        </Text>
      )}
    </Stack>
  );
}
