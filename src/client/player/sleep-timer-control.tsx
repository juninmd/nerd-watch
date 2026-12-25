import { Menu } from '@juninmd/sonido';
import { useEffect } from 'react';
import { Icon } from '../ui/icon.tsx';
import { cancelSleepTimer, startSleepTimer, syncSleepTimer, useSleepTimer } from './sleep-timer-store.ts';
import { formatSleepRemaining, SLEEP_TIMER_MINUTES, sleepTimerOptionLabel } from './sleep-timer.ts';

/** Menu do player: sem moldura e abrindo para cima (`.player-menu-bar` em styles/player.css). */
export const PLAYER_MENU_BAR = 'player-menu-bar';

/**
 * Botão/menu do temporizador de sono na barra do player. O tempo restante fica visível no gatilho enquanto ativo;
 * os controles do palco e da barra fixa desenham o mesmo estado do módulo.
 */
export function SleepTimerControl() {
  const { minutes, remainingMs } = useSleepTimer();
  const active = minutes !== null && remainingMs !== null;
  const time = active ? formatSleepRemaining(remainingMs) : null;

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(syncSleepTimer, 1000);
    return () => window.clearInterval(id);
  }, [active]);

  const items = [
    ...SLEEP_TIMER_MINUTES.map((option) => ({
      key: `sleep-${option}`,
      label: sleepTimerOptionLabel(option),
      icon: minutes === option ? <Icon name="check" size="sm" /> : undefined,
      onSelect: () => startSleepTimer(option),
    })),
    ...(active
      ? [
          {
            key: 'sleep-off',
            label: 'Desligar temporizador',
            icon: <Icon name="x" size="sm" />,
            separator: true,
            onSelect: cancelSleepTimer,
          },
        ]
      : []),
  ];

  return (
    <Menu
      className={PLAYER_MENU_BAR}
      align="end"
      trigger={
        <span className="inline-flex items-center gap-1 tabular-nums">
          <Icon name="moon" />
          {time && <span>{time}</span>}
        </span>
      }
      triggerLabel={time ? `Temporizador de sono: ${time} restantes. Alterar` : 'Temporizador de sono'}
      items={items}
    />
  );
}
