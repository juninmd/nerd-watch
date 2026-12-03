import { Button, Card, EmptyState, Grid, PageHeader, Skeleton, Text } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { getNasaVideo, type NasaDetailDto } from '../api/index.ts';
import { InlinePlayer } from '../player/inline-player.tsx';
import { parkPlayer } from '../player/player-dock.ts';
import { BackButton } from '../ui/back.tsx';
import { Icon } from '../ui/icon.tsx';

function NasaVideo({ v }: { v: NasaDetailDto }) {
  const [note, setNote] = useState('');
  return (
    <>
      <PageHeader variant="plain"
        titleAs="h1"
        leading={<BackButton fallback="/public-domain" />}
        title={v.title}
        description={[v.year, v.center, 'NASA'].filter(Boolean).join(' · ')}
      />
      <Grid min="320px" gap="xl">
        <div>
          <InlinePlayer
            item={{
              key: `nasa:${v.nasaId}`,
              src: v.videoUrl,
              title: v.title,
              subtitle: 'NASA',
              poster: v.thumbnailUrl,
              channelId: 'nasa',
              messageId: v.nasaId,
              durationSeconds: null,
              route: `/nasa/${encodeURIComponent(v.nasaId)}`,
              captions: { query: v.title },
            }}
            minimizable
            onUnsupported={() => setNote('O navegador não tocou este arquivo; use "Baixar o vídeo" ou abra na NASA.')}
          />
          <Text as="p" tone="dim" size="sm">
            {note}
          </Text>
          <p>{v.description || 'Sem descrição disponível.'}</p>
        </div>
        <div>
          <Card>
            <h3>Licença e origem</h3>
            <p>{v.license}</p>
            <Text as="p" tone="dim" size="sm">
              O uso da mídia não implica endosso da NASA.
            </Text>
            <Button
              variant="ghost"
              size="sm"
              href={v.pageUrl}
              target="_blank"
              rel="noopener noreferrer"
              iconStart={<Icon name="forward" size="sm" />}
            >
              Página na NASA
            </Button>
            <Button
              variant="ghost"
              size="sm"
              href={v.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              download
              iconStart={<Icon name="download" size="sm" />}
            >
              Baixar o vídeo
            </Button>
            {v.subtitleUrl && (
              <Button
                variant="ghost"
                size="sm"
                href={v.subtitleUrl}
                target="_blank"
                rel="noopener noreferrer"
                download
                iconStart={<Icon name="download" size="sm" />}
              >
                Baixar a legenda
              </Button>
            )}
          </Card>
        </div>
      </Grid>
    </>
  );
}

type Load = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; v: NasaDetailDto };

/** Vídeo da API oficial da NASA no player do app, com licença e origem ao lado. */
export function NasaPage({ nasaId }: { nasaId: string }) {
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  useEffect(() => {
    parkPlayer();
    let alive = true;
    getNasaVideo(nasaId)
      .then((v) => alive && setLoad({ kind: 'ready', v }))
      .catch(() => alive && setLoad({ kind: 'error' }));
    return () => {
      alive = false;
    };
  }, [nasaId]);

  if (load.kind === 'ready') return <NasaVideo v={load.v} />;
  return (
    <>
      <BackButton fallback="/public-domain" />
      {load.kind === 'loading' ? (
        <Skeleton media label="Carregando o vídeo" />
      ) : (
        <div role="alert">
          <EmptyState icon={<Icon name="alert" />} titleAs="h1" title="Vídeo indisponível na NASA agora" />
        </div>
      )}
    </>
  );
}
