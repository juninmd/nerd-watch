import { Avatar, Button, Card, EmptyState, Skeleton, Stack, Text } from '@juninmd/sonido';
import { useState } from 'react';
import { type CommunityAddonDto, installAddon, listCommunityAddons } from '../api/stremio.ts';
import { showToast } from '../app/state.ts';
import { useLoad } from '../catalog/use-load.ts';
import { Icon } from '../ui/icon.tsx';
import { resourceLabel } from './addon-links.ts';

/** A lista oficial tem dezenas de itens: abre com os de mais catálogos e deixa o resto atrás de um botão. */
const PREVIEW = 8;

function CommunityRow({ addon, onInstalled }: { addon: CommunityAddonDto; onInstalled: () => void }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle');
  const install = () => {
    setState('busy');
    installAddon(addon.manifestUrl)
      .then((a) => {
        setState('done');
        showToast(`Addon "${a.name}" instalado`);
        onInstalled();
      })
      .catch((err: Error) => {
        setState('idle');
        showToast(err.message || 'Não foi possível instalar o addon agora');
      });
  };
  return (
    <Card as="li" padding="md">
      <Stack direction="row" align="start" gap="md" wrap>
        <Avatar name={addon.name} src={addon.logo ?? undefined} size={40} referrerPolicy="no-referrer" />
        <Stack gap="xs" className="min-w-0 flex-1">
          <Text as="h3" weight="strong">{addon.name}</Text>
          {addon.description && <Text as="p" tone="dim" size="sm" className="wrap-anywhere">{addon.description}</Text>}
          <Text as="p" tone="dim" size="sm">
            {[...addon.resources.map(resourceLabel), addon.catalogs > 0 ? `${addon.catalogs} ${addon.catalogs === 1 ? 'catálogo' : 'catálogos'}` : ''].filter(Boolean).join(' · ')}
          </Text>
        </Stack>
        <Button size="sm" variant="secondary" loading={state === 'busy'} disabled={state === 'done'} iconStart={<Icon name={state === 'done' ? 'check' : 'plus'} size="sm" />} onClick={install}>
          {state === 'done' ? 'Instalado' : 'Instalar'}
        </Button>
      </Stack>
    </Card>
  );
}

/** Vitrine da lista oficial do Stremio: instala com um clique o que não pede conta nem chave. */
export function CommunityAddons({ onInstalled }: { onInstalled: () => void }) {
  const { data, error, retry } = useLoad(() => listCommunityAddons(), 'community');
  const [all, setAll] = useState(false);
  if (error) {
    return (
      <EmptyState
        icon={<Icon name="alert" />}
        title="A lista da comunidade não carregou"
        action={<Button size="sm" variant="secondary" onClick={retry}>Tentar de novo</Button>}
      />
    );
  }
  if (!data) return <Skeleton label="Carregando a lista da comunidade…" rows={3} media />;
  if (data.length === 0) return <EmptyState icon={<Icon name="plug" />} title="Nenhuma sugestão agora" />;
  const shown = all ? data : data.slice(0, PREVIEW);
  return (
    <Stack gap="md">
      <Stack as="ul" gap="md">
        {shown.map((a) => (
          <CommunityRow key={a.manifestUrl} addon={a} onInstalled={onInstalled} />
        ))}
      </Stack>
      {data.length > PREVIEW && (
        <div>
          <Button variant="ghost" size="sm" onClick={() => setAll((v) => !v)}>
            {all ? 'Mostrar menos' : `Mostrar todos (${data.length})`}
          </Button>
        </div>
      )}
    </Stack>
  );
}
