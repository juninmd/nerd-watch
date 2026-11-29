import { Card, Switch, TextField } from '@juninmd/sonido';
import { useState } from 'react';
import { parseTagInput } from '../../shared/tags.ts';
import { Icon } from '../ui/icon.tsx';
import { HIDE_TYPES, type HideRules, readHideRules, saveHideRules } from './hide-rules.ts';

/** Ajustes > Esconder: gêneros somem das estreias da Agenda; tipos somem dos catálogos de Descobrir. */
export function HideCard() {
  const [rules, setRules] = useState<HideRules>(readHideRules);
  const [text, setText] = useState(rules.genres.join(', '));
  const update = (next: HideRules) => {
    setRules(next);
    saveHideRules(next);
  };
  return (
    <Card padding="md">
      <div className="conn-head">
        <span className="conn-ic">
          <Icon name="sliders" />
        </span>
        <div>
          <h2>Esconder</h2>
          <p>O que você não quer ver nas estreias da Agenda e nos catálogos de Descobrir. Sua lista nunca some.</p>
        </div>
      </div>
      <TextField
        label="Gêneros"
        hint="Separe por vírgula. Ex.: reality, talk show"
        value={text}
        onChange={(e) => setText(e.currentTarget.value)}
        onBlur={() => {
          const genres = parseTagInput(text);
          setText(genres.join(', '));
          update({ ...rules, genres });
        }}
      />
      <div className="hide-types">
        {HIDE_TYPES.map((t) => (
          <Switch
            key={t.key}
            label={`Esconder ${t.label.toLowerCase()} em Descobrir`}
            checked={rules.types.includes(t.key)}
            onChange={(on) =>
              update({ ...rules, types: on ? [...rules.types, t.key] : rules.types.filter((k) => k !== t.key) })
            }
          />
        ))}
      </div>
    </Card>
  );
}
