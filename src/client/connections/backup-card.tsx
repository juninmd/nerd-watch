import { Alert, Button, Dialog, Stack, Text } from '@juninmd/sonido';
import { useRef, useState } from 'react';
import { exportBackup, importBackup } from '../api/index.ts';
import { Icon } from '../ui/icon.tsx';
import { datedFileName } from '../ui/time-format.ts';
import { ConnCard } from './conn-card.tsx';

type BackupAction = 'export' | 'import' | null;
type BackupResult = { kind: 'success' | 'danger'; message: string };

/** O arquivo escolhido só altera o banco após confirmação. O resultado fica visível no cartão. */
export function BackupCard() {
  const [busy, setBusy] = useState<BackupAction>(null);
  const [pending, setPending] = useState<File | null>(null);
  const [result, setResult] = useState<BackupResult | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const importButton = useRef<HTMLButtonElement>(null);

  const doExport = async () => {
    setResult(null);
    setBusy('export');
    try {
      const data = await exportBackup();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = datedFileName('nerd-watch-backup', 'json');
      a.click();
      URL.revokeObjectURL(url);
      setResult({ kind: 'success', message: 'Backup exportado.' });
    } catch {
      setResult({ kind: 'danger', message: 'Não foi possível exportar o backup. Tente novamente.' });
    } finally {
      setBusy(null);
    }
  };

  const closeConfirm = () => {
    setPending(null);
    requestAnimationFrame(() => importButton.current?.focus());
  };

  const doImport = async (picked: File) => {
    setPending(null);
    setResult(null);
    setBusy('import');
    requestAnimationFrame(() => document.getElementById('conn-backup')?.focus({ preventScroll: true }));
    try {
      const data = JSON.parse(await picked.text()) as unknown;
      const res = await importBackup(data);
      setResult({
        kind: 'success',
        message: `Backup importado: ${res.imported.titles} títulos e ${res.imported.libraryEntries} entradas na biblioteca.`,
      });
    } catch (err) {
      setResult({
        kind: 'danger',
        message: err instanceof SyntaxError
          ? 'O arquivo não contém um JSON válido. Escolha um backup exportado pelo Nerd Watch.'
          : 'Não foi possível importar o backup. Verifique o arquivo e tente novamente.',
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <ConnCard id="conn-backup" tabIndex={-1} icon="download" title="Backup completo" description="Exporte ou restaure sua biblioteca, notas e canais em um arquivo JSON.">
      <Stack gap="md">
        <Stack direction="row" gap="sm" wrap>
          <Button variant="secondary" iconStart={<Icon name="download" size="sm" />} loading={busy === 'export'} disabled={busy !== null} onClick={() => void doExport()}>
            Exportar backup
          </Button>
          <Button ref={importButton} variant="ghost" iconStart={<Icon name="upload" size="sm" />} loading={busy === 'import'} disabled={busy !== null} onClick={() => file.current?.click()}>
            Importar backup
          </Button>
          <input ref={file} type="file" accept=".json,application/json" hidden onChange={(event) => {
            const input = event.currentTarget;
            const picked = input.files?.[0];
            input.value = '';
            if (picked && !busy) setPending(picked);
          }} />
        </Stack>
        {result && (
          <Alert tone={result.kind} role={result.kind === 'danger' ? 'alert' : 'status'}>
            {result.message}
          </Alert>
        )}
      </Stack>
      <Dialog
        open={pending !== null}
        onClose={closeConfirm}
        title="Importar este backup?"
        description="A restauração pode substituir registros, notas e progresso de títulos que já existem neste computador."
        footer={
          <>
            <Button variant="secondary" onClick={closeConfirm}>Cancelar</Button>
            <Button variant="primary" disabled={!pending} onClick={() => pending && void doImport(pending)}>Confirmar importação</Button>
          </>
        }
      >
        <Text as="p" className="wrap-anywhere">{pending?.name}</Text>
      </Dialog>
    </ConnCard>
  );
}
