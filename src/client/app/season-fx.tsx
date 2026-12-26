import { useEffect, useState } from 'react';
import { applySeason, onSeasonChange } from './season-store.ts';
import type { Season } from './season.ts';

const useSeason = (): Season | null => {
  const [season, setSeason] = useState<Season | null>(applySeason);
  useEffect(() => onSeasonChange(() => setSeason(applySeason())), []);
  return season;
};

/** Emoji da data ao lado da marca. Decorativo: o nome acessível da marca não muda. */
export function SeasonMark() {
  const season = useSeason();
  if (!season) return null;
  return (
    <span className="nw-season-mark" aria-hidden title={season.label}>
      {season.emoji}
    </span>
  );
}
