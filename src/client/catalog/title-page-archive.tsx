import { Button, Text } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { type ArchiveDetailDto, getArchiveTitle } from '../api/index.ts';
import { InlinePlayer } from '../player/inline-player.tsx';
import { parkPlayer, stopIfOnPage } from '../player/player-dock.ts';
import { SubtitlesPanel } from '../player/subtitles.tsx';
import { TorrentPanel } from '../player/torrent-player.tsx';
import { EMBED_ALLOW, EMBED_SANDBOX } from '../player/watch-embed.ts';
import { titlePath } from '../ui/title-link.ts';
import { MyListButton, myListEntry } from './my-list-button.tsx';
import { LinkButton, SideCard } from './side-card.tsx';
import { TitleError, TitleSkeleton } from './title-error.tsx';
import { TitleScreen } from './title-screen.tsx';
import { useLoad } from './use-load.ts';

type PlayerMode = { kind: 'app'; src: string } | { kind: 'embed'; reason: string };

/** Player do app por padrão quando o item tem MP4/WebM; sem arquivo compatível (ou se o navegador não tocar), o embed da Archive. */
function ArchivePlayer({ d }: { d: ArchiveDetailDto }) {
  const [mode, setMode] = useState<PlayerMode>(
    d.directVideoUrl ? { kind: 'app', src: d.directVideoUrl } : { kind: 'embed', reason: '' },
  );
  const src = d.directVideoUrl;
  const toEmbed = (reason: string) => {
    stopIfOnPage();
    setMode({ kind: 'embed', reason });
  };
  return (
    <>
      {mode.kind === 'app' ? (
        <InlinePlayer
          item={{
            key: `archive:${d.identifier}`,
            src: mode.src,
            title: d.title,
            subtitle: 'Internet Archive',
            poster: d.posterUrl,
            channelId: 'archive',
            messageId: d.identifier,
            durationSeconds: null,
            route: titlePath('archive', '_', d.identifier),
            captions: {
              query: `${d.title} ${d.year ?? ''}`.trim(),
              archiveId: d.identifier,
              archiveHasSubtitle: Boolean(d.subtitleUrl),
            },
          }}
          minimizable
          onUnsupported={() =>
            toEmbed('O seu navegador não tocou este arquivo no player do app; usando o player da Archive.org.')
          }
        />
      ) : (
        <div className="relative aspect-video">
          <iframe src={d.embedUrl} allowFullScreen title={d.title} sandbox={EMBED_SANDBOX} allow={EMBED_ALLOW} className="size-full border-0" />
        </div>
      )}
      <Text as="p" tone="dim">
        Reprodução direta do Internet Archive: este título está em domínio público, sem custo e 100% legal.{' '}
        {mode.kind === 'app' && (
          <Button variant="link" size="sm" onClick={() => toEmbed('')}>
            Usar o player do Archive.org
          </Button>
        )}
        {mode.kind === 'embed' && mode.reason}
        {/* Escolha do usuário (sem erro): dá para voltar ao player do app. */}
        {mode.kind === 'embed' && !mode.reason && src && (
          <Button variant="link" size="sm" onClick={() => setMode({ kind: 'app', src })}>
            Usar o player do app
          </Button>
        )}
      </Text>
    </>
  );
}

/** Ficha de um item de domínio público do Internet Archive, com player, torrent oficial e legendas. */
export function ArchiveTitle({ identifier }: { identifier: string }) {
  const { data: d, error, retry, reload } = useLoad(() => getArchiveTitle(identifier), identifier);
  useEffect(() => parkPlayer(), []);
  if (error) return <TitleError onRetry={retry} />;
  if (!d) return <TitleSkeleton />;
  return (
    <TitleScreen
      title={d.title}
      posterUrl={d.posterUrl}
      facts={['Domínio público', d.year ? String(d.year) : null, 'Internet Archive']}
      synopsis={d.overview || 'Sem sinopse disponível para este item.'}
      actions={<MyListButton titleId={d.titleId} entry={myListEntry(d.library)} onChange={reload} />}
      stage={
        <section className="title-stage" aria-label="Assistir agora">
          <ArchivePlayer d={d} />
        </section>
      }
      tabs={[
        {
          key: 'download',
          label: 'Baixar e P2P',
          content: (
            <div className="title-details">
              <SideCard title="Baixar">
                <LinkButton href={d.torrentUrl} icon="download" block>
                  Torrent oficial (Internet Archive)
                </LinkButton>
                <LinkButton href={d.detailsUrl} icon="forward" block>
                  Página no archive.org
                </LinkButton>
              </SideCard>
              <SideCard title="Assistir por P2P">
                {d.hasPlayableVideo === false ? (
                  <Text as="p" tone="dim" size="sm">
                    Este item da Archive só tem formatos que o navegador não toca (OGV/AVI). Baixe pelo torrent para ver num player de vídeo.
                  </Text>
                ) : (
                  <TorrentPanel identifier={d.identifier} title={d.title} posterUrl={d.posterUrl} />
                )}
              </SideCard>
            </div>
          ),
        },
        {
          key: 'subtitles',
          label: 'Legendas',
          content: (
            <>
              {d.subtitleUrl && (
                <LinkButton href={d.subtitleUrl} icon="download" variant="primary">
                  Legenda hospedada na Archive.org
                </LinkButton>
              )}
              <SubtitlesPanel query={`${d.title} ${d.year ?? ''}`.trim()} />
            </>
          ),
        },
      ]}
    />
  );
}
