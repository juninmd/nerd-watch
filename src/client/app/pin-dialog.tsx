/** Pergunta o PIN da casa num diálogo e confere no servidor. Resolve `true` só com o PIN certo. */
import { Button, Dialog, Stack, Text, TextField } from '@juninmd/sonido';
import { useState } from 'react';
import { checkHousePin } from '../api/profiles.ts';
import { openOverlay } from '../ui/overlay.tsx';
import { rememberPin, validPin } from './house-pin.ts';

function PinDialog({ reason, onDone }: { reason: string; onDone: (ok: boolean) => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = () => {
    if (!validPin(pin) || busy) return;
    setBusy(true);
    checkHousePin(pin)
      .then((r) => {
        if (r === 'ok') {
          rememberPin(pin);
          onDone(true);
          return;
        }
        setPin('');
        setError(r === 'busy' ? 'Muitas tentativas. Espere um minuto.' : 'PIN incorreto.');
      })
      .catch(() => setError('Não foi possível conferir o PIN.'))
      .finally(() => setBusy(false));
  };
  return (
    <Dialog
      open
      onClose={() => onDone(false)}
      title="PIN da casa"
      description={reason}
      footer={
        <Stack direction="row" gap="sm" justify="end">
          <Button variant="ghost" onClick={() => onDone(false)}>
            Cancelar
          </Button>
          <Button disabled={!validPin(pin) || busy} onClick={submit}>
            Continuar
          </Button>
        </Stack>
      }
    >
      <TextField
        label="PIN"
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={8}
        autoFocus
        value={pin}
        error={error ?? undefined}
        onChange={(e) => {
          setError(null);
          setPin(e.currentTarget.value.replace(/\D/g, ''));
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') submit();
        }}
      />
      <Text tone="dim" size="sm">
        De 4 a 8 números.
      </Text>
    </Dialog>
  );
}

export const askHousePin = (reason: string): Promise<boolean> =>
  new Promise((resolve) => {
    openOverlay((close) => (
      <PinDialog
        reason={reason}
        onDone={(ok) => {
          close();
          resolve(ok);
        }}
      />
    ));
  });
