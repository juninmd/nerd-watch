import { Avatar, Button, Card, ConfirmButton, Stack, Text, Tooltip } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { type AddonDto, getAddonStatus, removeAddon, setAddonEnabled } from '../api/stremio.ts';
import { navigate } from '../app/router.ts';
import { showToast } from '../app/state.ts';
import { Icon } from '../ui/icon.tsx';
import { addonPath, canBrowse, capabilitySummary, resourceLabel } from './addon-links.ts';

const useStatus = (id: string): string => {
  const [status, setStatus] = useState('verificando…');
  useEffect(() => {
    let alive = true;
    getAddonStatus(id)
      .then((s) => {
        if (alive) setStatus(s.ok ? 'Status: respondendo' : `Status: erro (${s.error ?? 'sem resposta'})`);
      })
      .catch(() => {
        if (alive) setStatus('status: não foi possível verificar');
      });
    return () => {
      alive = false;
    };
  }, [id]);
  return status;
};

/** Um addon instalado: o que entrega, se responde, e as ações de explorar, ligar/desligar e remover. */
export function AddonRow({ addon: a, onChanged }: { addon: AddonDto; onChanged: () => void }) {
  const status = useStatus(a.id);
  const [busy, setBusy] = useState(false);

  const toggle = () => {
    setBusy(true);
    setAddonEnabled(a.id, !a.enabled)
      .then((updated) => {
        showToast(updated.enabled ? `"${updated.name}" ligado de novo` : `"${updated.name}" desligado: não entra em título, busca nem quadros`);
        onChanged();
      })
      .catch(() => showToast('Não foi possível mudar o addon agora'))
      .finally(() => setBusy(false));
  };

  const remove = () => {
    setBusy(true);
    removeAddon(a.id)
      .then(onChanged)
      .catch(() => {
        setBusy(false);
        showToast('Não foi possível remover o addon');
      });
  };

  return (
    <Card as="li" padding="md">
      <Stack direction="row" align="start" gap="md" wrap>
        <Avatar name={a.name} src={a.logo ?? undefined} size={48} referrerPolicy="no-referrer" />
        <Stack gap="xs">
          <h3>
            {a.name} {a.version && <small>v{a.version}</small>} {!a.enabled && <small>· desligado</small>}
          </h3>
          <Text as="p" tone="dim" size="sm">{a.host}</Text>
          {a.description && <Text as="p" className="line-clamp-3" title={a.description}>{a.description}</Text>}
          <Text as="p" tone="dim" size="sm">{capabilitySummary(a)}</Text>
          <Text as="p" tone="dim" size="sm">{status}</Text>
          <Text as="p" tone="dim" size="sm">{a.resources.map(resourceLabel).join(' · ')}</Text>
        </Stack>
      </Stack>
      <Stack direction="row" gap="sm" wrap>
        {canBrowse(a) && (
          <Button size="sm" onClick={() => navigate(addonPath(a.id))}>
            Explorar
          </Button>
        )}
        <Tooltip content={a.enabled ? 'Desligar: para de ser consultado nos títulos, busca e quadros' : 'Ligar de novo'}>
          <Button variant="ghost" size="sm" aria-pressed={a.enabled} disabled={busy} iconStart={<Icon name="power" size="sm" />} onClick={toggle}>
            {a.enabled ? 'Ligado' : 'Desligado'}
          </Button>
        </Tooltip>
        <ConfirmButton
          variant="ghost"
          size="sm"
          disabled={busy}
          aria-label={`Remover ${a.name}`}
          iconStart={<Icon name="trash" size="sm" />}
          ask={`Remover o addon "${a.name}"? Nada do seu histórico muda; para voltar a usar, cole o link de novo.`}
          confirmLabel="Remover"
          cancelLabel="cancelar"
          onConfirm={remove}
        >
          Remover
        </ConfirmButton>
      </Stack>
    </Card>
  );
}
