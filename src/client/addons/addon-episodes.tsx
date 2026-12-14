import { Button, Card, SearchField, Select, Stack, Text } from '@juninmd/sonido';
import { useState } from 'react';
import { episodeLabel } from './addon-episode.ts';
import { releasedLabel } from './episode-art.ts';
import { type AddonVideo, filterEpisodes, groupEpisodes } from './episode-model.ts';

interface AddonEpisodesProps {
  episodes: readonly AddonVideo[];
  /** Episódio aberto agora: a lista marca e a temporada acompanha. */
  current: string;
  onPick: (id: string) => void;
}

/** "Extras" (season null) vira o valor vazio do `<select>`. */
const seasonValue = (season: number | null): string => (season === null ? '' : String(season));

/** Episódios do item do addon por temporada, com filtro por nome ou número. */
export function AddonEpisodes({ episodes, current, onPick }: AddonEpisodesProps) {
  const seasons = groupEpisodes(episodes);
  const [season, setSeason] = useState<number | null>(seasons[0]?.season ?? null);
  const [filter, setFilter] = useState('');
  const [followed, setFollowed] = useState(current);

  // Episódio de outra temporada (link direto, "continuar assistindo"): troca a temporada antes de marcar.
  if (followed !== current) {
    setFollowed(current);
    const ep = episodes.find((v) => v.id === current);
    if (ep && (ep.season ?? null) !== season) setSeason(ep.season ?? null);
  }

  const group = seasons.find((s) => s.season === season) ?? seasons[0];
  const visible = filterEpisodes(group?.episodes ?? [], filter);

  return (
    <Card>
      <h3>Episódios</h3>
      <Stack gap="sm">
        {/* Uma temporada só não precisa de seletor. */}
        {seasons.length > 1 && (
          <Select
            label="Temporada"
            value={seasonValue(season)}
            options={seasons.map((s) => ({ value: seasonValue(s.season), label: `${s.label} (${s.episodes.length})` }))}
            onChange={(v) => setSeason(v === '' ? null : Number(v))}
          />
        )}
        <SearchField
          label="Filtrar episódio"
          placeholder="filtrar episódio"
          autoComplete="off"
          value={filter}
          onChange={setFilter}
        />
      </Stack>
      <Stack as="ul" gap="md">
        {visible.map((v) => (
          <li key={v.id} className="flex min-w-0 items-start gap-3">
            {v.thumbnail && (
              <img
                src={v.thumbnail}
                alt=""
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="aspect-video w-24 shrink-0 rounded-md bg-[var(--sn-color-surface-2)] object-cover"
              />
            )}
            <div className="min-w-0 flex-1">
              <Button
                variant="ghost"
                size="sm"
                aria-current={v.id === current ? 'true' : undefined}
                onClick={() => onPick(v.id)}
              >
                {episodeLabel(v)}
              </Button>
              {v.released && <Text as="p" tone="dim" size="sm">{releasedLabel(v.released)}</Text>}
              {/* Fechada por padrão: a sinopse de um episódio ainda não visto pode ter spoiler. */}
              {v.overview && (
                <details>
                  <summary>Sinopse</summary>
                  <Text as="p" tone="dim" size="sm" className="wrap-anywhere">{v.overview}</Text>
                </details>
              )}
            </div>
          </li>
        ))}
      </Stack>
      {/* Temporada sem resultado do filtro: mensagem em vez de lista vazia sem explicação. */}
      {visible.length === 0 && <Text as="p" tone="dim">Nenhum episódio com esse filtro.</Text>}
    </Card>
  );
}
