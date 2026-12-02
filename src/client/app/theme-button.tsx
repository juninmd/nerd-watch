import { ThemeSwitcher } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { getThemePref, onThemeChange, setThemePref, THEME_OPTIONS } from './theme.ts';

/** Troca de tema da barra: menu com todos os temas do Sonido e "Sistema". */
export function ThemeButton() {
  const [pref, setPref] = useState(getThemePref);
  useEffect(() => onThemeChange(setPref), []);
  // No celular só a amostra de cor: o nome do tema fica no aria-label do botão.
  return (
    <ThemeSwitcher
      className="max-[560px]:[&_[class*=trigger]>span:not(.sn-swatch)]:hidden max-[560px]:[&_[class*=trigger]]:px-2"
      value={pref}
      onChange={setThemePref}
      themes={THEME_OPTIONS}
    />
  );
}
