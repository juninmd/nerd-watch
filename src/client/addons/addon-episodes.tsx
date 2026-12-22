import { EmptyState, SearchField, Select } from '@juninmd/sonido';
import { useState } from 'react';
import { EpisodeCard } from '../catalog/episode-card.tsx';
import { type AddonVideo, filterEpisodes, groupEpisodes, toEpisodeView } from './episode-model.ts';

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
    <section className="episodes" aria-label="Episódios">
      <div className="toolbar">
        {/* Uma temporada só não precisa de seletor. */}
        {seasons.length > 1 && (
          <Select
            label="Temporada"
            value={seasonValue(season)}
            options={seasons.map((s) => ({ value: seasonValue(s.season), label: `${s.label} (${s.episodes.length})` }))}
            onChange={(v) => setSeason(v === '' ? null : Number(v))}
          />
        )}
        <SearchField label="Buscar episódio" placeholder="Nome ou número" autoComplete="off" value={filter} onChange={setFilter} />
      </div>
      {/* Temporada sem resultado do filtro: mensagem em vez de lista vazia sem explicação. */}
      {visible.length === 0 && <EmptyState title="Nenhum episódio com esse filtro" />}
      <div className="episodes__grid">
        {visible.map((v) => (
          // Sinopse fechada por padrão: a de um episódio ainda não visto pode ter spoiler.
          <EpisodeCard
            key={v.id}
            ep={toEpisodeView(v)}
            state={v.id === current ? 'current' : 'unseen'}
            currentLabel="Aberto agora"
            spoiler={v.id !== current && Boolean(v.overview)}
            blur={false}
            onOpen={() => onPick(v.id)}
          />
        ))}
      </div>
    </section>
  );
}
