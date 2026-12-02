import { Stack, Text, TextField } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { parseTagInput } from '../../shared/tags.ts';

interface TagFieldProps {
  tags: string[];
  busy: boolean;
  onSave: (tags: string[]) => void;
}

/** Tags livres separadas por vírgula; grava ao sair do campo ou com Enter, só se mudou. */
export function TagField({ tags, busy, onSave }: TagFieldProps) {
  // Compara pelo texto: a tela pai recria o array a cada render e isso não pode apagar o que se digita.
  const joined = tags.join(', ');
  const [text, setText] = useState(joined);
  useEffect(() => setText(joined), [joined]);
  const commit = () => {
    const next = parseTagInput(text);
    if (next.join(', ') !== joined) onSave(next);
    else setText(joined);
  };
  return (
    <Stack gap="sm">
      <TextField
        label="Tags"
        hint="Separe por vírgula. Ex.: terror, com a família"
        compact
        value={text}
        disabled={busy}
        onChange={(e) => setText(e.currentTarget.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
        }}
      />
      {tags.length > 0 && (
        <Text as="p" size="sm" tone="dim">
          {tags.map((t) => `#${t}`).join(' · ')}
        </Text>
      )}
    </Stack>
  );
}
