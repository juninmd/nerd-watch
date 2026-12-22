import { Alert, Button, Card, PageHeader, Skeleton, Stack, Text } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { useAbortable } from '../app/use-abortable.ts';
import { usePageTitle } from '../app/use-page-title.ts';
import type { DockItem } from '../player/dock-item.ts';
import { InlinePlayer } from '../player/inline-player.tsx';
import { parkPlayer } from '../player/player-dock.ts';
import { BackButton } from '../ui/back.tsx';
import { Icon } from '../ui/icon.tsx';
import { RetryState } from '../ui/retry-state.tsx';

interface PublicMedia {
  item: DockItem;
  metadata: string;
  description: string;
  license: string;
  licenseUrl?: string | null;
  credit?: string;
  pageUrl: string;
  subtitleUrl?: string | null;
  downloadLabel: string;
}

type Load = 'loading' | 'error' | PublicMedia;

function MediaDetail({ media }: { media: PublicMedia }) {
  const [unsupported, setUnsupported] = useState(false);
  const { item } = media;
  usePageTitle(item.title);
  return (
    <div className="@container">
      <Stack gap="lg">
        <PageHeader
          variant="plain"
          titleAs="h1"
          className=""
          leading={<BackButton label="Voltar" fallback="/public-domain" />}
          title={item.title}
          description={media.metadata}
        />
        <div className="grid min-w-0 items-start gap-6 @min-[52rem]:grid-cols-[minmax(0,1fr)_minmax(16rem,21rem)]">
          <Stack gap="lg" className="min-w-0">
            <div className="overflow-hidden rounded-xl border border-[var(--sn-color-border-soft)] bg-[var(--sn-color-surface)]">
              <InlinePlayer item={item} minimizable onUnsupported={() => setUnsupported(true)} />
            </div>
            {unsupported && <Alert tone="warning">O navegador não conseguiu reproduzir o arquivo. Use o link de download ou abra a página de origem.</Alert>}
            {media.description && (
              <div>
                <Text as="h2" size="lg" weight="strong">Sobre o vídeo</Text>
                <Text as="p" tone="dim" className="mt-2 whitespace-pre-line wrap-anywhere">{media.description}</Text>
              </div>
            )}
          </Stack>
          <aside aria-labelledby="media-license">
            <Card surface="solid" padding="md">
              <Stack gap="md">
                <Text id="media-license" as="h2" size="lg" weight="strong">Licença e origem</Text>
                {media.licenseUrl ? (
                  <Button variant="link" className="justify-start" href={media.licenseUrl} target="_blank" rel="noopener noreferrer">{media.license}</Button>
                ) : (
                  <Text>{media.license}</Text>
                )}
                {media.credit && <Text as="p" tone="dim" size="sm">{media.credit}</Text>}
                <Stack gap="xs">
                  <Button variant="secondary" href={media.pageUrl} target="_blank" rel="noopener noreferrer" iconStart={<Icon name="forward" size="sm" />}>
                    Página de origem
                  </Button>
                  {media.downloadLabel && (
                    <Button variant="ghost" href={item.src} target="_blank" rel="noopener noreferrer" download iconStart={<Icon name="download" size="sm" />}>
                      {media.downloadLabel}
                    </Button>
                  )}
                  {media.subtitleUrl && (
                    <Button variant="ghost" href={media.subtitleUrl} target="_blank" rel="noopener noreferrer" download iconStart={<Icon name="download" size="sm" />}>
                      Baixar a legenda
                    </Button>
                  )}
                </Stack>
              </Stack>
            </Card>
          </aside>
        </div>
      </Stack>
    </div>
  );
}

/** Ficha de vídeo aberto: ambos os provedores passam pelo mesmo player e pelos mesmos estados. */
export function PublicMediaPage({ id, provider, loadMedia }: {
  id: string;
  provider: string;
  loadMedia(id: string, signal: AbortSignal): Promise<PublicMedia>;
}) {
  const [media, setMedia] = useState<Load>('loading');
  const { signal, reload } = useAbortable(id);
  useEffect(() => {
    parkPlayer();
  }, []);
  useEffect(() => {
    loadMedia(id, signal)
      .then((detail) => !signal.aborted && setMedia(detail))
      .catch(() => !signal.aborted && setMedia('error'));
  }, [id, signal, loadMedia]);
  if (media === 'loading') return (
    <>
      <BackButton label="Voltar" fallback="/public-domain" />
      <Skeleton media label="Carregando o vídeo" />
    </>
  );
  if (media === 'error') return (
    <>
      <BackButton label="Voltar" fallback="/public-domain" />
      <RetryState titleAs="h1" title={`Vídeo indisponível em ${provider}`} onRetry={() => {
        setMedia('loading');
        reload();
      }} />
    </>
  );
  return <MediaDetail media={media} />;
}
