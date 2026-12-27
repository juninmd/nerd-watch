import { EmptyState, Grid, Skeleton, Stack, Text } from '@juninmd/sonido';

import { useEffect, useState } from 'react';
import { type HealthResponse, health } from '../api/index.ts';
import { listSources, type SourceDto } from '../api/sources.ts';
import { navigate } from '../app/router.ts';
import { useAbortable } from '../app/use-abortable.ts';
import { TelegramLogin } from '../channels/telegram-login.tsx';
import { resolveVersionStatus, type VersionStatus } from '../platform/version-info.ts';
import { versionLabel } from '../platform/version.ts';
import type { IconName } from '../ui/icons.ts';
import { PageHead } from '../ui/page-head.tsx';
import { RetryState } from '../ui/retry-state.tsx';
import { ConnCard } from './conn-card.tsx';
import { DriveConnect } from './drive-connect.tsx';
import { IptvCard } from './iptv-card.tsx';
import { SourceCard } from './source-card.tsx';
import { TraktActions } from './trakt-actions.tsx';

interface Integration {
  title: string;
  icon: IconName;
  on: boolean;
  onText: string;
  offText: string;
}

const integrations = (h: HealthResponse): Integration[] => [
  {
    title: 'Catálogo TMDB',
    icon: 'film',
    on: h.tmdbEnabled,
    onText: 'Busca de filmes, séries e novelas ativa.',
    offText: 'Defina TMDB_API_KEY no .env (chave grátis em themoviedb.org) para buscar filmes e séries. Domínio público e sua lista funcionam sem ela.',
  },
  {
    title: 'Catálogo TVmaze',
    icon: 'calendar',
    on: true,
    onText: 'Séries e datas de episódios da TVmaze: ativo, sem chave.',
    offText: 'Indisponível.',
  },
  {
    title: 'Catálogo AniList',
    icon: 'film',
    on: true,
    onText: 'Anime do AniList: ativo, sem chave.',
    offText: 'Indisponível.',
  },
  {
    title: 'Legendas (OpenSubtitles)',
    icon: 'list',
    on: h.openSubtitlesEnabled,
    onText: 'Legendas do OpenSubtitles ativas.',
    offText: 'Opcional: defina OPENSUBTITLES_API_KEY no .env. Sem ela, as legendas vêm dos addons públicos do Stremio.',
  },
  {
    title: 'Streaming P2P',
    icon: 'play',
    on: h.torrentEnabled,
    onText: 'Reprodução do acervo de domínio público via torrent ativa.',
    offText: 'Desligado neste servidor (TORRENT_ENABLED).',
  },
];

/** Desktop: a versão instalada (a mesma que o auto-update compara); no navegador, a do servidor. */
function VersionInfo() {
  const [status, setStatus] = useState<VersionStatus | null>(null);
  useEffect(() => {
    let alive = true;
    void resolveVersionStatus().then((s) => {
      if (alive) setStatus(s);
    });
    return () => {
      alive = false;
    };
  }, []);
  if (!status) return null;
  return (
    <Stack direction="row" align="center" gap="sm" wrap>
      <Text tone="dim" numeric>
        {status.installed ? versionLabel(status.version) : `Versão: v${status.version}`}
      </Text>
      {status.latest && (
        <a className="nw-version-link" href={status.latest.url} target="_blank" rel="noopener noreferrer">
          Nova versão v{status.latest.version} disponível
        </a>
      )}
    </Stack>
  );
}

/** Central de conexões: status de cada integração, login guiado do Telegram, fontes de vídeo e Trakt. */
export function ConnectionsPage({ query }: { query: URLSearchParams }) {
  const [sources, setSources] = useState<SourceDto[] | 'loading' | 'error'>('loading');
  const [healthInfo, setHealthInfo] = useState<HealthResponse | 'loading' | 'error'>('loading');
  const [traktVersion, setTraktVersion] = useState(0);
  const { signal: sourcesSignal, reload: retrySources } = useAbortable();
  const { signal: healthSignal, reload: retryHealth } = useAbortable();
  const redirectBackup = query.get('focus') === 'backup';

  useEffect(() => {
    if (redirectBackup) navigate('/data');
  }, [redirectBackup]);

  useEffect(() => {
    if (redirectBackup) return;
    setSources('loading');
    void listSources(sourcesSignal)
      .then((list) => !sourcesSignal.aborted && setSources(list.filter((source) => !source.ownCard)))
      .catch(() => !sourcesSignal.aborted && setSources('error'));
  }, [redirectBackup, sourcesSignal]);

  useEffect(() => {
    if (redirectBackup) return;
    setHealthInfo('loading');
    void health(healthSignal)
      .then((result) => !healthSignal.aborted && setHealthInfo(result))
      .catch(() => !healthSignal.aborted && setHealthInfo('error'));
  }, [redirectBackup, healthSignal]);

  return (
    <>
      <PageHead title="Conexões" description="Tudo que o app usa de fora, num lugar só: o que está ligado, o que falta e como resolver." />
      <Stack gap="xl">
        <section aria-labelledby="account-connections">
          <Stack gap="md">
            <Text as="h2" id="account-connections" size="lg" weight="strong">Contas e armazenamento</Text>
            <Grid min="28rem" max={2} align="start">
              <TelegramLogin />
              <DriveConnect />
            </Grid>
          </Stack>
        </section>
        <section aria-labelledby="video-connections">
          <Stack gap="md">
            <Text as="h2" id="video-connections" size="lg" weight="strong">Fontes de vídeo</Text>
            <IptvCard />
            {sources === 'loading' ? (
              <Skeleton label="Carregando fontes de vídeo" rows={3} />
            ) : sources === 'error' ? (
              <RetryState title="Não foi possível listar as fontes de vídeo" onRetry={retrySources} />
            ) : sources.length === 0 ? (
              <EmptyState title="Nenhuma fonte adicional disponível" />
            ) : (
              <Grid min="22rem" max={3} align="start">
                {sources.map((source) => (
                  <SourceCard
                    key={source.id}
                    initial={source}
                    onChange={source.id === 'trakt' ? () => setTraktVersion((version) => version + 1) : undefined}
                    extra={source.id === 'trakt' ? <TraktActions version={traktVersion} /> : undefined}
                  />
                ))}
              </Grid>
            )}
          </Stack>
        </section>
        <section aria-labelledby="server-connections">
          <Stack gap="md">
            <Text as="h2" id="server-connections" size="lg" weight="strong">Recursos do servidor</Text>
            {healthInfo === 'loading' ? (
              <Skeleton label="Consultando os recursos do servidor" rows={3} />
            ) : healthInfo === 'error' ? (
              <RetryState title="Não foi possível consultar o estado do servidor" onRetry={retryHealth} />
            ) : (
              <Grid min="20rem" max={3} align="start">
                {integrations(healthInfo).map((integration) => (
                  <ConnCard
                    key={integration.title}
                    icon={integration.icon}
                    title={integration.title}
                    description={integration.on ? integration.onText : integration.offText}
                    status={{ ok: integration.on, label: integration.on ? 'Ativo' : 'Desligado' }}
                  />
                ))}
              </Grid>
            )}
          </Stack>
        </section>
      </Stack>
      <VersionInfo />
    </>
  );
}
