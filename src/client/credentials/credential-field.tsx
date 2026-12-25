import { Badge, Button, ConfirmButton, Field, InputGroup, Stack, Text } from '@juninmd/sonido';
import { useState } from 'react';
import { type CredentialDto, removeCredential, saveCredentialValue, testCredentialValue } from '../api/credentials.ts';
import { showToast } from '../app/state.ts';
import { Icon } from '../ui/icon.tsx';
import { credentialStatus } from './credentials-model.ts';

/** Um campo de credencial. O segredo digitado só vive no estado do campo e é limpo depois de salvar. */
export function CredentialField({ field: f, onChanged }: { field: CredentialDto; onChanged: () => void }) {
  const [value, setValue] = useState(f.secret ? '' : (f.value ?? ''));
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const save = async () => {
    const v = value.trim();
    if (!v) return setMsg({ text: 'Digite um valor para salvar.', ok: false });
    setBusy(true);
    try {
      await saveCredentialValue(f.key, v);
      setValue('');
      // Um erro anterior não pode sobrar na tela depois de um salvar bem-sucedido.
      setMsg(null);
      showToast(`${f.label} salva`);
      onChanged();
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : 'Não foi possível salvar', ok: false });
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    setMsg({ text: 'Testando…', ok: true });
    try {
      const r = await testCredentialValue(f.key);
      setMsg({ text: r.message, ok: r.ok });
    } catch {
      setMsg({ text: 'Não foi possível testar', ok: false });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await removeCredential(f.key);
      setMsg(null);
      showToast(`${f.label} removida`);
      onChanged();
    } catch (err) {
      setMsg({ text: err instanceof Error ? err.message : 'Não foi possível remover', ok: false });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack gap="sm">
      <Stack direction="row" justify="between" align="center" gap="sm" wrap>
        <code>{f.key}</code>
        <Badge tone={f.configured ? 'success' : 'neutral'} dot>
          {credentialStatus(f)}
        </Badge>
      </Stack>
      <Field className="min-w-0">
        <Field.Label htmlFor={`cred-${f.key}`}>{f.label}</Field.Label>
        <InputGroup className="w-full min-w-0">
          <InputGroup.Input
            className="w-0 flex-1"
            id={`cred-${f.key}`}
            aria-describedby={`cred-${f.key}-help`}
            type={f.secret && !reveal ? 'password' : 'text'}
            autoComplete="off"
            spellCheck={false}
            value={value}
            placeholder={f.configured && f.secret ? 'deixe em branco para manter' : f.placeholder}
            onChange={(e) => setValue(e.currentTarget.value)}
          />
          {f.secret && (
            <InputGroup.Addon align="inline-end" aria-hidden={false} className="shrink-0 px-1">
              <InputGroup.Button aria-label="Mostrar ou ocultar o que você digitou" aria-pressed={reveal} onClick={() => setReveal((r) => !r)}>
                <Icon name="eye" size="sm" />
              </InputGroup.Button>
            </InputGroup.Addon>
          )}
        </InputGroup>
        <Field.Description id={`cred-${f.key}-help`}>{f.help}{f.restart ? ' Vale depois de reiniciar o app.' : ''}</Field.Description>
      </Field>
      <Text as="p" tone={msg?.ok ? 'success' : 'danger'} role="status">
        {msg?.text}
      </Text>
      <Stack direction="row" gap="sm" wrap>
        <Button variant="primary" size="sm" disabled={busy} onClick={() => void save()}>
          Salvar
        </Button>
        {f.testable && (
          <Button variant="ghost" size="sm" disabled={busy || !f.configured} onClick={() => void test()}>
            Testar
          </Button>
        )}
        <ConfirmButton
          size="sm"
          disabled={busy || !f.configured}
          iconStart={<Icon name="trash" size="sm" />}
          ask={`Remover ${f.label}? Ela sai do .env deste computador.`}
          confirmLabel="Remover"
          onConfirm={() => void remove()}
        >
          Remover
        </ConfirmButton>
      </Stack>
    </Stack>
  );
}
