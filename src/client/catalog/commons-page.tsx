import { Button, Card, EmptyState, Grid, PageHeader, Skeleton, Text } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { type CommonsVideoDto, getCommonsVideo } from '../api/index.ts';
import { InlinePlayer } from '../player/inline-player.tsx';
import { parkPlayer } from '../player/player-dock.ts';
import { BackButton } from '../ui/back.tsx';
import { Icon } from '../ui/icon.tsx';

function CommonsVideo({ v }: { v: CommonsVideoDto }) {
  const [note, setNote] = useState('');
  return (
    <>
      <PageHeader variant="plain"
        titleAs="h1"
        leading={<BackButton fallback="/public-domain" />}
        title={v.name}
        description={[v.license, 'Wikimedia Commons', v.author].filter(Boolean).join(' · ')}
      />
      <Grid min="320px" gap="xl">
        <div>
          <InlinePlayer
            item={{
              key: `commons:${v.title}`,
              src: v.videoUrl,
              title: v.name,
              subtitle: 'Wikimedia Commons',
              poster: v.thumbnailUrl,
              channelId: 'commons',
              messageId: v.title,
              durationSeconds: null,
              route: `/commons/${encodeURIComponent(v.title)}`,
              captions: { query: v.name },
            }}
            minimizable
            onUnsupported={() =>
              setNote('O navegador não tocou este formato (comum em .ogv); use "Baixar o arquivo" ou abra no Commons.')
            }
          />
          <Text as="p" tone="dim" size="sm">
            {note}
          </Text>
          <p>{v.description || 'Sem descrição disponível.'}</p>
        </div>
        <div>
          <Card>
            <h3>Licença e origem</h3>
            <p>
              {v.licenseUrl ? (
                <a href={v.licenseUrl} target="_blank" rel="noopener noreferrer">
                  {v.license}
                </a>
              ) : (
                v.license
              )}
            </p>
            <Button
              variant="ghost"
              size="sm"
              href={v.pageUrl}
              target="_blank"
              rel="noopener noreferrer"
              iconStart={<Icon name="forward" size="sm" />}
            >
              Página no Commons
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
              Baixar o arquivo
            </Button>
          </Card>
        </div>
      </Grid>
    </>
  );
}

type Load = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; v: CommonsVideoDto };

/** Vídeo do Wikimedia Commons (domínio público ou licença livre) no player do app, com licença e origem ao lado. */
export function CommonsPage({ title }: { title: string }) {
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  useEffect(() => {
    parkPlayer();
    let alive = true;
    getCommonsVideo(title)
      .then((v) => alive && setLoad({ kind: 'ready', v }))
      .catch(() => alive && setLoad({ kind: 'error' }));
    return () => {
      alive = false;
    };
  }, [title]);

  if (load.kind === 'ready') return <CommonsVideo v={load.v} />;
  return (
    <>
      <BackButton fallback="/public-domain" />
      {load.kind === 'loading' ? (
        <Skeleton media label="Carregando o vídeo" />
      ) : (
        <div role="alert">
          <EmptyState icon={<Icon name="alert" />} title="Vídeo indisponível no Commons agora" />
        </div>
      )}
    </>
  );
}
