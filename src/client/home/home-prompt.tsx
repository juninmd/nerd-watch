import { Button } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { openCommandPalette } from '../app/command-palette.ts';
import { openPickDialog } from '../library/pick-dialog.tsx';
import { Icon } from '../ui/icon.tsx';
import { clockLabel, todayLabel } from './home-greeting.ts';

const MINUTE = 60_000;

/** Acorda na virada do minuto, não a cada segundo. */
function useMinute(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setTimeout(() => setNow(new Date()), MINUTE - (Date.now() % MINUTE));
    return () => clearTimeout(timer);
  }, [now]);
  return now;
}

function HomeClock() {
  const now = useMinute();
  return (
    <p className="home-clock">
      <span>{todayLabel(now)}</span>
      <time>{clockLabel(now)}</time>
    </p>
  );
}

/** Topo do Início: a pergunta que abre a busca, o sorteio para quem não sabe o que ver e a hora. */
export function HomePrompt() {
  return (
    <div className="home-prompt">
      <button type="button" className="home-prompt__field" aria-haspopup="dialog" onClick={openCommandPalette}>
        <Icon name="search" />
        <span>O que você quer assistir hoje?</span>
      </button>
      <Button className="home-prompt__pick" variant="ghost" size="lg" iconStart={<Icon name="dice" size="sm" />} onClick={openPickDialog}>
        Sortear
      </Button>
      <HomeClock />
    </div>
  );
}
