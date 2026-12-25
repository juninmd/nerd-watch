/** Definir, trocar ou remover o PIN da casa, dentro de "Perfis da casa". */
import { Button, Stack, Text, TextField } from '@juninmd/sonido';
import { useState } from 'react';
import { saveHousePin } from '../api/profiles.ts';
import { housePinSet, rememberPin, setPinKnown, validPin } from './house-pin.ts';
import { showToast } from './state.ts';

export function HousePinSection() {
  const [set, setSet] = useState(housePinSet());
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const save = (next: string | null) => {
    setBusy(true);
    saveHousePin(next)
      .then((r) => {
        setPinKnown(r.pinSet);
        rememberPin(next);
        setSet(r.pinSet);
        setPin('');
        showToast(next ? 'PIN da casa salvo' : 'PIN da casa removido');
      })
      .catch((err: unknown) => showToast(err instanceof Error && err.message ? err.message : 'Não foi possível salvar o PIN'))
      .finally(() => setBusy(false));
  };
  return (
    <div className="nw-profile-pin">
      <Stack gap="xs">
        <Text weight="strong">PIN da casa</Text>
        <Text tone="dim" size="sm">
          {set
            ? 'Pedido para sair de um perfil infantil e para mexer nos perfis.'
            : 'Sem PIN, qualquer pessoa sai do perfil infantil e muda os perfis.'}
        </Text>
      </Stack>
      <div className="nw-profile-new">
        <TextField
          label={set ? 'Novo PIN' : 'Criar PIN'}
          type="password"
          inputMode="numeric"
          autoComplete="new-password"
          maxLength={8}
          placeholder="4 a 8 números"
          value={pin}
          onChange={(e) => setPin(e.currentTarget.value.replace(/\D/g, ''))}
        />
        <Button variant="secondary" disabled={!validPin(pin) || busy} onClick={() => save(pin)}>
          {set ? 'Trocar' : 'Salvar'}
        </Button>
      </div>
      {set && (
        <Stack direction="row" justify="end">
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => save(null)}>
            Remover PIN
          </Button>
        </Stack>
      )}
    </div>
  );
}
