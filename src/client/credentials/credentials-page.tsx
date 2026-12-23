import { Grid, Skeleton } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { listCredentials } from '../api/credentials.ts';
import { useAbortable } from '../app/use-abortable.ts';
import { ConnCard } from '../connections/conn-card.tsx';
import type { IconName } from '../ui/icons.ts';
import { PageHead } from '../ui/page-head.tsx';
import { RetryState } from '../ui/retry-state.tsx';
import { CredentialField } from './credential-field.tsx';
import { type CredentialSection, groupCredentials } from './credentials-model.ts';

const SECTION_ICON: Record<CredentialSection['id'], IconName> = { catalog: 'film', telegram: 'send', drive: 'database', notify: 'bell' };

/** Tela dedicada às chaves e tokens. Segredos nunca voltam do servidor: aparecem só como "configurada ••••1234". */
export function CredentialsPage() {
  const [sections, setSections] = useState<CredentialSection[] | null>(null);
  const [failed, setFailed] = useState(false);
  const { signal, reload } = useAbortable();
  useEffect(() => {
    setFailed(false);
    void listCredentials(signal)
      .then(({ groups, fields }) => !signal.aborted && setSections(groupCredentials(fields, groups)))
      .catch(() => !signal.aborted && setFailed(true));
  }, [signal]);

  return (
    <>
      <PageHead
        title="Credenciais"
        description={
          <>
            Chaves e tokens dos serviços. Ficam só no <code>.env</code> deste computador (acesso restrito ao seu usuário) e nunca voltam para a tela.
          </>
        }
      />
      {failed && <RetryState title="Não foi possível carregar as credenciais" onRetry={reload} />}
      {!failed && sections === null && (
        <Skeleton label="Carregando credenciais" rows={6} />
      )}
      {sections && (
        <Grid min="340px" max={2} align="start">
          {sections.map((s) => (
            <ConnCard key={s.id} icon={SECTION_ICON[s.id]} title={s.label} description={null}>
              {s.fields.map((f) => (
                // Muda o estado salvo = campo novo: o valor exibido e os botões voltam ao que o servidor diz.
                <CredentialField key={`${f.key}:${f.configured}:${f.value ?? ''}:${f.hint ?? ''}`} field={f} onChanged={reload} />
              ))}
            </ConnCard>
          ))}
        </Grid>
      )}
    </>
  );
}
