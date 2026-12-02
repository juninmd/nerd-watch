import { Button, Grid, Text } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { type ArchiveDetailDto, getArchiveTitle } from '../api/index.ts';
import { StatusActions } from '../library/status-actions.tsx';
import { InlinePlayer } from '../player/inline-player.tsx';
import { parkPlayer, stopIfOnPage } from '../player/player-dock.ts';
import { SubtitlesPanel } from '../player/subtitles.tsx';
import { TorrentPanel } from '../player/torrent-player.tsx';
import { BackLink } from '../ui/back.tsx';
import { titlePath } from '../ui/title-link.ts';
import { LinkButton, SideCard } from './side-card.tsx';
import { TitleError, TitleSkeleton } from './title-error.tsx';
import { TitleHero } from './title-hero.tsx';
import { useLoad } from './use-load.ts';
import { parseStoredTags } from '../../shared/tags.ts';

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
          <iframe src={d.embedUrl} allowFullScreen title={d.title} className="size-full border-0" />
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
  const query = `${d.title} ${d.year ?? ''}`.trim();
  return (
    <div>
      <BackLink href="#/library" label="Voltar" useHistory />
      <TitleHero
        title={d.title}
        posterUrl={d.posterUrl}
        meta={[
          'Domínio público',
          d.year ? String(d.year) : null,
          'Internet Archive',
        ]}
        overview={d.overview || 'Sem sinopse disponível para este item.'}
      />
      <Grid min="320px" max={2} gap="xl" className="xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div>
          <Text as="h2" size="lg" weight="strong">
            Assistir agora, dentro do app
          </Text>
          <ArchivePlayer d={d} />
        </div>
        <div>
          <SideCard title="Sua lista">
            <StatusActions
              titleId={d.titleId}
              entryId={d.library?.id ?? null}
              watchStatus={d.library?.watch_status ?? null}
              rating={d.library?.rating ?? null}
              rewatchCount={d.library?.rewatch_count ?? 0}
              tags={parseStoredTags(d.library?.tags ?? null)}
              onChange={reload}
            />
          </SideCard>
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
                Este item da Archive só tem formatos que o navegador não toca (OGV/AVI). Baixe pelo torrent ao lado para
                ver num player de vídeo.
              </Text>
            ) : (
              <TorrentPanel identifier={d.identifier} title={d.title} posterUrl={d.posterUrl} />
            )}
          </SideCard>
          <SideCard title="Legendas">
            {d.subtitleUrl && (
              <LinkButton href={d.subtitleUrl} icon="download" variant="primary" block>
                Legenda hospedada na Archive.org
              </LinkButton>
            )}
            <SubtitlesPanel query={query} />
          </SideCard>
        </div>
      </Grid>
    </div>
  );
}
