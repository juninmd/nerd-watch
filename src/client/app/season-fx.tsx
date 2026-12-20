import { type CSSProperties, useEffect, useMemo, useState } from 'react';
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

const COUNT = 14;

/** Chuva leve de emojis da data. Só CSS anima; com movimento reduzido some. */
export function SeasonFx() {
  const season = useSeason();
  const drops = useMemo(
    () =>
      season
        ? Array.from({ length: COUNT }, (_, i) => ({
            emoji: season.fall[i % season.fall.length] as string,
            // Espalhamento determinístico: sem Math.random, a chuva não pula a cada render.
            style: { '--x': `${(i * 37) % 100}%`, '--d': `${14 + ((i * 5) % 9)}s`, '--delay': `${-((i * 3) % 14)}s`, '--s': `${0.9 + ((i * 7) % 6) / 10}rem` } as CSSProperties,
          }))
        : [],
    [season],
  );
  if (!season) return null;
  return (
    <div className="nw-season-fx" aria-hidden>
      {drops.map((d, i) => (
        <span key={`${i}-${d.emoji}`} style={d.style}>
          {d.emoji}
        </span>
      ))}
    </div>
  );
}
