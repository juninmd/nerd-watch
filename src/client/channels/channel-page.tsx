import { Badge, Card, ConfirmButton, EmptyState, Grid, Stack, Tabs } from '@juninmd/sonido';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { deleteTelegramChannel, getTelegramChannel, refreshTelegramLinks, syncTelegramChannelMeta, type TelegramChannelDetailDto, type TelegramItemDto } from '../api/index.ts';
import { navigate } from '../app/router.ts';
import { showToast } from '../app/state.ts';
import { usePageTitle } from '../app/use-page-title.ts';
import { handleLabel } from '../connections/source-modes.ts';
import { StatusActions } from '../library/status-actions.tsx';
import { getQueueOrder, savedPosition } from '../player/player-dock.ts';
import { BackLink } from '../ui/back.tsx';
import { Icon } from '../ui/icon.tsx';
import { ChannelSkeleton } from './channel-card.tsx';
import { ChannelHero } from './channel-hero.tsx';
import { buildChannelList } from './channel-list.ts';
import { PinnedSection, TopicsSection } from './channel-sections.tsx';
import { pinnedVideos, topicPlaylists } from './channel-sections.ts';
import { ALL, buildTopicTabs } from './channel-topics.ts';
import { ChannelVideos, PAGE_SIZE, type ViewState } from './channel-videos.tsx';
import { getListMode } from './list-mode.ts';
import { mergeOlderItems } from './load-all.ts';
import { useLoadAll } from './use-load-all.ts';
import { isLoadingAll } from './video-count.ts';
import { watchPath } from './telegram-items.ts';
import { parseStoredTags } from '../../shared/tags.ts';

type Section = 'videos' | 'topics' | 'pins';

/** Tela de um canal (Telegram ou outra fonte de vídeo): cabeçalho, vídeos com busca/abas e barra lateral. */
export function ChannelPage({ titleId }: { titleId: string }) {
  const [d, setD] = useState<TelegramChannelDetailDto | null>(null);
  const [failed, setFailed] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [section, setSection] = useState<Section>('videos');
  const [view, setView] = useState<ViewState>(() => ({
    q: '',
    list: getListMode(),
    shown: PAGE_SIZE,
    topic: ALL,
    order: getQueueOrder(),
    duration: 'any',
    unwatched: false,
  }));
  const loadSeq = useRef(0);
  // Já tentou sincronizar tópicos/fixadas nesta visita: não repete a cada recarregamento.
  const metaTried = useRef(false);
  const alive = useRef(true);
  const loadingAll = useRef(false);

  const load = useCallback(() => {
    const seq = ++loadSeq.current;
    // Recalcula o vínculo automático com a biblioteca atual antes de mostrar a lista (idempotente, sem falhar a tela).
    refreshTelegramLinks(titleId)
      .catch(() => undefined)
      .then(() => getTelegramChannel(titleId, { fillThumbs: true }))
      .then((detail) => {
        if (!alive.current || seq !== loadSeq.current) return;
        // Lendo o canal inteiro: o detalhe pode ter saído antes das últimas páginas chegarem; junta em vez de perder o que já veio.
        setD((prev) =>
          loadingAll.current && prev?.titleId === detail.titleId
            ? { ...detail, items: mergeOlderItems(prev.items, detail.items), canLoadMore: prev.canLoadMore && detail.canLoadMore }
            : detail,
        );
        // Tópicos e fixadas vêm do Telegram: busca uma vez por visita (conta pessoal) e redesenha só se algo mudou.
        if (detail.mode === 'personal' && !detail.syncedAt && !metaTried.current) {
          metaTried.current = true;
          syncTelegramChannelMeta(titleId).then(
            () => {
              if (alive.current) load();
            },
            () => undefined,
          );
        }
      })
      .catch(() => {
        if (alive.current && seq === loadSeq.current) setFailed(true);
      });
  }, [titleId]);

  useEffect(() => {
    alive.current = true;
    load();
    return () => {
      alive.current = false;
    };
  }, [load]);

  usePageTitle(d?.title);

  // Páginas do canal inteiro chegando: junta à lista (o servidor já guardou cada uma no banco).
  const applyLoaded = useCallback((items: TelegramItemDto[], exhausted: boolean) => {
    setD((prev) => {
      if (!prev) return prev;
      const merged = mergeOlderItems(prev.items, items);
      return { ...prev, items: merged, itemCount: merged.length, canLoadMore: exhausted ? false : prev.canLoadMore };
    });
  }, []);
  const loader = useLoadAll(d ? { titleId: d.titleId, mode: d.mode, canLoadMore: d.canLoadMore } : null, applyLoaded);
  loadingAll.current = isLoadingAll(loader.status);

  const patch = useCallback((next: Partial<ViewState>) => setView((v) => ({ ...v, ...next })), []);
  const tabs = useMemo(() => (d ? buildTopicTabs(d.items, d.topics ?? []) : []), [d]);
  const topic = view.topic !== ALL && !tabs.some((t) => t.id === view.topic) ? ALL : view.topic;
  const list = useMemo(() => {
    // "Visto" é a marca de fim salva por vídeo (a mesma do selo no card).
    const watched = (messageId: string) => (d ? savedPosition(`${d.titleId}:${messageId}`)?.done === true : false);
    return buildChannelList(d?.items ?? [], view.order, topic, tabs, view.q, { duration: view.duration, unwatched: view.unwatched }, watched);
  }, [d, view.order, topic, tabs, view.q, view.duration, view.unwatched]);

  const pins = useMemo(() => d?.pins ?? [], [d]);
  const pinned = useMemo(() => pinnedVideos(d?.items ?? [], pins), [d, pins]);
  const playlists = useMemo(() => topicPlaylists(d?.items ?? [], tabs), [d, tabs]);

  if (failed && !d) return <EmptyState icon={<Icon name="alert" />} titleAs="h1" title="Não foi possível carregar esse canal" />;
  if (!d) return <ChannelSkeleton />;

  // O vídeo abre na tela de reprodução, com os próximos do canal ao lado; o player fixo só vem de "Minimizar".
  const play = (from: number) => {
    const item = list.matches[from];
    if (item) navigate(watchPath(d.titleId, item.messageId));
  };

  const playItem = (item: { messageId: string }) => {
    const at = list.matches.findIndex((m) => m.messageId === item.messageId);
    if (at >= 0) play(at);
    else navigate(watchPath(d.titleId, item.messageId));
  };

  const openTopic = (id: string) => {
    patch({ topic: id, shown: PAGE_SIZE });
    setSection('videos');
  };

  const sections = [
    { key: 'videos' as const, label: 'Vídeos', badge: <Badge>{d.items.length}</Badge> },
    ...(tabs.length > 0 ? [{ key: 'topics' as const, label: 'Tópicos', badge: <Badge>{tabs.length}</Badge> }] : []),
    ...(pins.length > 0 ? [{ key: 'pins' as const, label: 'Fixados', badge: <Badge>{pins.length}</Badge> }] : []),
  ];
  const current = sections.some((s) => s.key === section) ? section : 'videos';

  const remove = () => {
    setDeleting(true);
    deleteTelegramChannel(d.titleId)
      .then(() => {
        showToast('Canal removido');
        navigate('/telegram');
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Falha ao remover');
        setDeleting(false);
      });
  };

  return (
    <>
      <BackLink href="#/telegram" label="Canais" />
      <ChannelHero d={d} topicCount={tabs.length} onPlayAll={() => play(0)} />
      <Grid min="min(100%, 360px)" align="start">
        <Stack gap="md">
          {sections.length > 1 && <Tabs items={sections} value={current} onChange={setSection} label="Seções do canal" />}
          {current === 'videos' && (
            <ChannelVideos
              d={d}
              tabs={tabs}
              view={{ ...view, topic }}
              patch={patch}
              list={list}
              onPlay={play}
              pinned={pinned}
              onPlayItem={playItem}
              onShowPins={() => setSection('pins')}
              reload={load}
              loader={loader}
            />
          )}
          {current === 'topics' && <TopicsSection lists={playlists} onOpen={openTopic} />}
          {current === 'pins' && <PinnedSection channelId={d.titleId} handle={d.handle} items={d.items} pins={pins} onPlay={playItem} />}
        </Stack>
        <Stack as="aside" gap="md">
          <Card>
            <h3>Sua lista</h3>
            <StatusActions
              titleId={d.titleId}
              entryId={d.library?.id ?? null}
              watchStatus={d.library?.watch_status ?? null}
              rating={d.library?.rating ?? null}
              rewatchCount={d.library?.rewatch_count ?? 0}
              tags={parseStoredTags(d.library?.tags ?? null)}
              onChange={load}
            />
          </Card>
          <ConfirmButton
            size="sm"
            ask={`Remover ${handleLabel(d.handle, d.title)} do app? Os vídeos importados e o seu status somem (o canal no Telegram não é afetado).`}
            confirmLabel="Remover"
            iconStart={<Icon name="trash" size="sm" />}
            loading={deleting}
            onConfirm={remove}
          >
            Remover canal
          </ConfirmButton>
        </Stack>
      </Grid>
    </>
  );
}
