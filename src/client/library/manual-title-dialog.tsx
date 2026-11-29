import { Button, Dialog, NumberInput, Select, TextField } from '@juninmd/sonido';
import { useState } from 'react';
import { createManualTitle, type ManualTitleInput, updateManualTitle } from '../api/manual-titles.ts';
import { navigate } from '../app/router.ts';
import { showToast } from '../app/state.ts';
import { openOverlay } from '../ui/overlay.tsx';
import { titlePath } from '../ui/title-link.ts';

const TYPES = [
  { value: 'movie', label: 'Filme' },
  { value: 'tv', label: 'Série' },
];

interface Props {
  /** Com `sourceId`, edita; sem, cria e abre a ficha nova. */
  sourceId?: string;
  initial?: ManualTitleInput;
  onSaved?: () => void;
}

/** Formulário de título manual: para o que nenhum catálogo encontra. */
function ManualTitleDialog({ sourceId, initial, onSaved, onClose }: Props & { onClose: () => void }) {
  const [form, setForm] = useState<ManualTitleInput>(initial ?? { title: '', mediaType: 'movie' });
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<ManualTitleInput>) => setForm((f) => ({ ...f, ...patch }));
  const year = new Date().getFullYear();

  const save = () => {
    if (!form.title.trim()) return showToast('dê um nome ao título');
    setBusy(true);
    const req = sourceId ? updateManualTitle(sourceId, form) : createManualTitle(form);
    req
      .then((item) => {
        onClose();
        onSaved?.();
        showToast(sourceId ? 'título atualizado' : `${item.title.title} entrou em "quero ver"`);
        if (!sourceId) navigate(titlePath('manual', item.title.mediaType, item.title.sourceId));
      })
      .catch((err: unknown) => {
        setBusy(false);
        showToast(err instanceof Error ? err.message : 'não foi possível salvar');
      });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={sourceId ? 'Editar título' : 'Adicionar à mão'}
      description="Para o que a busca não acha: um curta, um filme de festival, um vídeo de família."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button loading={busy} onClick={save}>
            Salvar
          </Button>
        </>
      }
    >
      <div className="manual-form">
        <TextField label="Nome" value={form.title} maxLength={200} onChange={(e) => set({ title: e.currentTarget.value })} />
        <Select label="Tipo" options={TYPES} value={form.mediaType} onChange={(v) => set({ mediaType: v as 'movie' | 'tv' })} />
        <NumberInput label="Ano" value={form.year ?? null} min={1870} max={year} onChange={(v) => set({ year: v })} />
        <TextField
          label="Endereço do pôster"
          hint="Opcional, https."
          inputMode="url"
          value={form.posterUrl ?? ''}
          onChange={(e) => set({ posterUrl: e.currentTarget.value || null })}
        />
        <TextField
          label="Sinopse"
          multiline
          rows={3}
          maxLength={2000}
          value={form.overview ?? ''}
          onChange={(e) => set({ overview: e.currentTarget.value || null })}
        />
      </div>
    </Dialog>
  );
}

export const openManualTitleDialog = (props: Props = {}): void => {
  openOverlay((close) => <ManualTitleDialog {...props} onClose={close} />);
};
