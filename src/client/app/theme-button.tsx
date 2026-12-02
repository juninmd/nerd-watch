import { Button } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { Icon } from '../ui/icon.tsx';
import { getThemePref, nextThemePref, onThemeChange, setThemePref, THEME_LABEL, type ThemePref } from './theme.ts';

const ICON: Record<ThemePref, 'moon' | 'sun' | 'monitor'> = { dark: 'moon', light: 'sun', system: 'monitor' };

/** Troca o tema da barra: escuro → claro → sistema. O ícone mostra a preferência atual. */
export function ThemeButton() {
  const [pref, setPref] = useState<ThemePref>(getThemePref);
  useEffect(() => onThemeChange(setPref), []);
  const label = `Tema: ${THEME_LABEL[pref]}. Trocar para ${THEME_LABEL[nextThemePref(pref)]}`;
  return (
    <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={() => setThemePref(nextThemePref(pref))}>
      <Icon name={ICON[pref]} size="sm" />
    </Button>
  );
}
