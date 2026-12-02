import { Button, EmptyState, PageHeader, Skeleton, Stack, TextField } from '@juninmd/sonido';
import { type FormEvent, useCallback, useEffect, useId, useRef, useState } from 'react';
import { type AddonDto, installAddon, listAddons } from '../api/stremio.ts';
import { showToast } from '../app/state.ts';
import { Icon } from '../ui/icon.tsx';
import { AddonRow } from './addon-row.tsx';

type ListState = AddonDto[] | 'loading' | 'error';

function AddonList({ list, onChanged }: { list: ListState; onChanged: () => void }) {
  if (list === 'loading') return <Skeleton label="Carregando addons…" rows={3} media />;
  if (list === 'error') return <EmptyState icon={<Icon name="alert" />} title="Não foi possível carregar os addons" />;
  if (list.length === 0) return <EmptyState icon={<Icon name="plug" />} title="Nenhum addon instalado ainda" />;
  return (
    <Stack as="ul" gap="md" className="addon-list">
      {list.map((a) => (
        <AddonRow key={a.id} addon={a} onChanged={onChanged} />
      ))}
    </Stack>
  );
}

export function AddonsPage() {
  const [list, setList] = useState<ListState>('loading');
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [installing, setInstalling] = useState(false);
  const inputId = useId();
  const focusInput = () => document.getElementById(inputId)?.focus();
  const loadSeq = useRef(0);
  const alive = useRef(true);

  const load = useCallback(() => {
    const seq = ++loadSeq.current;
    return listAddons()
      .then((addons) => {
        if (alive.current && seq === loadSeq.current) setList(addons);
      })
      .catch(() => {
        if (alive.current && seq === loadSeq.current) setList('error');
      });
  }, []);

  useEffect(() => {
    alive.current = true;
    void load();
    return () => {
      alive.current = false;
    };
  }, [load]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = url.trim();
    if (!value) {
      setError('cole o link do manifest do addon');
      focusInput();
      return;
    }
    setError('');
    setInstalling(true);
    installAddon(value)
      .then((a) => {
        if (!alive.current) return;
        setUrl('');
        showToast(`Addon "${a.name}" instalado`);
        return load();
      })
      .catch((err: Error) => {
        if (!alive.current) return;
        setError(err.message);
        focusInput();
      })
      .finally(() => {
        if (alive.current) setInstalling(false);
      });
  };

  const hasCatalog = Array.isArray(list) && list.some((a) => a.catalogs.length > 0);

  return (
    <div className="addons-page">
      <PageHeader titleAs="h1"
        title="Addons do Stremio"
        description={
          <>
            Cole o link do <code>manifest.json</code> (ou <code>stremio://…</code>) para trazer catálogo, streams e legendas de um addon. Nada vem
            instalado; o conteúdo e a licença são de quem publica o addon.
          </>
        }
      />
      <form className="chip-row form-row" noValidate onSubmit={submit}>
        <TextField
          id={inputId}
          className="grow"
          label="Link do manifest do addon"
          type="text"
          inputMode="url"
          placeholder="https://…/manifest.json"
          autoComplete="off"
          spellCheck={false}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          error={error || undefined}
        />
        <Button type="submit" size="sm" loading={installing} iconStart={<Icon name="plus" size="sm" />}>
          Instalar
        </Button>
      </form>
      {hasCatalog && (
        <p className="chip-row">
          <Button variant="ghost" size="sm" href="#/descobrir" iconStart={<Icon name="grid" size="sm" />}>
            Descobrir nos catálogos
          </Button>
        </p>
      )}
      <div aria-live="polite">
        <AddonList list={list} onChanged={() => void load()} />
      </div>
    </div>
  );
}
