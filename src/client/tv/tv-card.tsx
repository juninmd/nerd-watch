import { Card, Select } from '@juninmd/sonido';
import { useState } from 'react';
import { SectionHead } from '../app/section-head.tsx';
import { getTvPref, setTvPref, TV_PREFS, type TvPref } from './tv-mode.ts';

/** Ajuste do modo TV, por aparelho. */
export function TvCard() {
  const [pref, setPref] = useState<TvPref>(getTvPref);
  return (
    <Card padding="md">
      <SectionHead
        icon="cast"
        title="Modo TV"
        text="Letras maiores e tudo pelo controle remoto: setas, OK e Voltar. O automático liga sozinho em Smart TV."
      />
      <Select
        label="Neste aparelho"
        options={[...TV_PREFS]}
        value={pref}
        onChange={(v) => {
          setTvPref(v as TvPref);
          setPref(v as TvPref);
        }}
      />
    </Card>
  );
}
