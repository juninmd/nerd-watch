import { Button, EmptyState, Grid, SearchField, Section, Select, Stack, Switch, Text } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { acceptTelegramSuggestions, refreshTelegramChannel, type TelegramChannelDetailDto, type TelegramItemDto } from '../api/index.ts';
import { showToast } from '../app/state.ts';
import { canRefreshMode } from '../connections/source-modes.ts';
import { QUEUE_ORDER_OPTIONS, type QueueOrder, setQueueOrder } from '../player/player-dock.ts';
import { Icon } from '../ui/icon.tsx';
import { VideosFooter } from './channel-footer.tsx';
import type { ChannelList } from './channel-list.ts';
import { PinnedShelf } from './channel-sections.tsx';
import { TopicTabs } from './channel-side.tsx';
import { ALL, type TopicTab } from './channel-topics.ts';
import { VideoItem } from './channel-video-item.tsx';
import { setListMode } from './list-mode.ts';
import type { LoadAllControls } from './use-load-all.ts';
import { isLoadingAll, videoCountLabel } from './video-count.ts';
import { DURATION_OPTIONS, type DurationRange, hasFilters } from './video-filters.ts';

/** Quantos cards aparecem de cada vez: milhares de vídeos carregados não viram milhares de nós no DOM. */
export const PAGE_SIZE = 60;

/** Estado da lista que sobrevive a um recarregamento do canal (carregar mais antigos, buscar no Telegram…). */
export interface ViewState {
  q: string;
  list: boolean;
  shown: number;
  /** Aba de subgrupo ativa (`ALL` = todos agrupados). */
  topic: string;
  order: QueueOrder;
  /** Faixa de duração e "só não assistidos": valem para a lista inteira do canal (lida página por página) e não ficam salvos. */
  duration: DurationRange;
  unwatched: boolean;
}

interface ChannelVideosProps {
  d: TelegramChannelDetailDto;
  tabs: readonly TopicTab[];
  view: ViewState;
  patch: (next: Partial<ViewState>) => void;
  list: ChannelList<TelegramItemDto>;
  onPlay: (index: number) => void;
  /** Vídeos de posts fixados: prateleira no topo de "Todos". */
  pinned: readonly TelegramItemDto[];
  onPlayItem: (item: TelegramItemDto) => void;
  onShowPins: () => void;
  reload: () => void;
  /** Leitura do canal inteiro (página por página): estado, continuar e pausar. */
  loader: LoadAllControls;
}

export function ChannelVideos({ d, tabs, view, patch, list, onPlay, pinned, onPlayItem, onShowPins, reload, loader }: ChannelVideosProps) {
  const [text, setText] = useState(view.q);
  const [refreshing, setRefreshing] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const remote = d.mode === 'personal' || d.mode === 'public';

  // Busca com folga de 150 ms para não refiltrar milhares de vídeos a cada tecla; limpar vale na hora.
  useEffect(() => {
    if (text === view.q) return;
    const t = setTimeout(() => patch({ q: text, shown: PAGE_SIZE }), text ? 150 : 0);
    return () => clearTimeout(t);
  }, [text, view.q, patch]);

  const refresh = () => {
    setRefreshing(true);
    refreshTelegramChannel(d.titleId)
      .then((res) => {
        showToast(`Canal atualizado: ${res.itemCount} vídeo(s)`);
        reload();
      })
      .catch(() => showToast('Não foi possível atualizar agora'))
      .finally(() => setRefreshing(false));
  };

  const accept = () => {
    setAccepting(true);
    acceptTelegramSuggestions(d.titleId)
      .then((res) => {
        showToast(`${res.accepted} vínculo(s) confirmado(s)`);
        reload();
      })
      .catch(() => showToast('Não foi possível confirmar as sugestões agora'))
      .finally(() => setAccepting(false));
  };

  const setList = (on: boolean) => {
    if (view.list === on) return;
    setListMode(on);
    patch({ list: on });
  };

  const total = d.items.length;
  const visible = list.matches.slice(0, view.shown);
  const filtered = view.q.trim() !== '' || hasFilters(view);
  const loadingAll = isLoadingAll(loader.status);
  const count = videoCountLabel({ total, matches: list.matches.length, visible: visible.length, filtered, incomplete: d.canLoadMore, status: loader.status });
  const suggested = d.items.filter((i) => i.link?.status === 'suggested').length;
  const groups = groupByHeading(visible, list.headings);

  return (
    <Stack gap="lg">
      <Section
        title="Vídeos"
        action={
          <Stack direction="row" align="end" gap="sm" wrap>
            {total > 1 && (
              <Select
                label="Ordem dos vídeos"
                options={[...QUEUE_ORDER_OPTIONS]}
                value={view.order}
                onChange={(v) => {
                  setQueueOrder(v as QueueOrder);
                  patch({ order: v as QueueOrder });
                }}
              />
            )}
            {total > 0 && (
              <Stack role="group" aria-label="Modo de exibição" direction="row" gap="xs">
                <Button size="icon" variant={view.list ? 'ghost' : 'primary'} aria-pressed={!view.list} aria-label="Ver em grade" title="Grade" onClick={() => setList(false)}>
                  <Icon name="grid" size="sm" />
                </Button>
                <Button size="icon" variant={view.list ? 'primary' : 'ghost'} aria-pressed={view.list} aria-label="Ver em lista" title="Lista" onClick={() => setList(true)}>
                  <Icon name="list" size="sm" />
                </Button>
              </Stack>
            )}
            {canRefreshMode(d.mode) && (
              <Button variant="ghost" size="sm" iconStart={<Icon name="download" size="sm" />} loading={refreshing} onClick={refresh}>
                Atualizar
              </Button>
            )}
          </Stack>
        }
      >
        <Stack gap="md">
          {d.mode === 'bot' && <Text as="p" tone="dim">Modo bot só recebe vídeos postados a partir de agora: sem histórico retroativo.</Text>}
          {suggested > 0 && (
            <Stack as="section" direction="row" align="center" gap="sm" wrap aria-label="Sugestões de vínculo">
              <Text>{suggested} sugestão(ões) de vínculo para confirmar</Text>
              <Button variant="ghost" size="sm" loading={accepting} onClick={accept}>
                Aceitar sugestões
              </Button>
            </Stack>
          )}
          <Stack gap="xs">
            <SearchField label="Buscar nos vídeos deste canal" placeholder="buscar nos vídeos" autoComplete="off" value={text} onChange={setText} />
            {total > 1 && (
              <Stack direction="row" align="end" gap="md" wrap>
                <Select
                  label="Duração"
                  options={[...DURATION_OPTIONS]}
                  value={view.duration}
                  onChange={(v) => patch({ duration: v as DurationRange, shown: PAGE_SIZE })}
                />
                <Switch label="Só não assistidos" checked={view.unwatched} onChange={(on) => patch({ unwatched: on, shown: PAGE_SIZE })} />
              </Stack>
            )}
            <Text as="span" tone="dim" role="status" aria-live="polite">
              {count}
            </Text>
          </Stack>
          <TopicTabs tabs={tabs} active={view.topic} total={total} onChange={(topic) => patch({ topic, shown: PAGE_SIZE })} />
          {view.topic === ALL && !view.q.trim() && <PinnedShelf channelId={d.titleId} videos={pinned} onPlay={onPlayItem} onAll={onShowPins} />}
          {groups.map((g) => (
            <Stack key={g.key} gap="md">
              {g.heading !== null && (
                <Stack direction="row" align="center" gap="sm" wrap>
                  <Text as="h3" weight="strong">
                    {d.title} › {g.heading}
                  </Text>
                  {g.topicId && (
                    <Button variant="ghost" size="sm" onClick={() => patch({ topic: g.topicId ?? ALL, shown: PAGE_SIZE })}>
                      Ver tudo
                    </Button>
                  )}
                </Stack>
              )}
              {view.list ? (
                <Stack gap="md">
                  {g.entries.map(({ item, index }) => (
                    <VideoItem key={item.messageId} channelId={d.titleId} item={item} row onPlay={() => onPlay(index)} onLinked={reload} />
                  ))}
                </Stack>
              ) : (
                <Grid min="236px" align="start">
                  {g.entries.map(({ item, index }) => (
                    <VideoItem key={item.messageId} channelId={d.titleId} item={item} row={false} onPlay={() => onPlay(index)} onLinked={reload} />
                  ))}
                </Grid>
              )}
            </Stack>
          ))}
          {total === 0 ? (
            <EmptyState
              icon={<Icon name="inbox" />}
              title={
                d.mode === 'bot' ? 'Nenhum vídeo ainda: o bot precisa estar adicionado como admin do canal, e só grava o que for postado a partir de agora' : 'Nenhum vídeo encontrado nesse canal ainda'
              }
            />
          ) : list.matches.length === 0 && view.q.trim() ? (
            <EmptyState
              icon={<span aria-hidden="true">🔎</span>}
              title={d.canLoadMore ? `Nenhum vídeo com “${view.q.trim()}” entre os ${total} carregados` : `Nenhum vídeo com “${view.q.trim()}” nesse canal`}
              description={loadingAll ? 'O canal ainda está carregando: o resultado cresce conforme os vídeos chegam' : remote && d.canLoadMore ? 'Use o botão abaixo para procurar no canal inteiro' : undefined}
            />
          ) : list.matches.length === 0 ? (
            <EmptyState
              icon={<span aria-hidden="true">🔎</span>}
              title={d.canLoadMore ? `Nenhum vídeo com esse filtro entre os ${total} carregados` : 'Nenhum vídeo com esse filtro nesse canal'}
              description={loadingAll ? 'O canal ainda está carregando: o resultado cresce conforme os vídeos chegam' : d.canLoadMore ? 'Continue carregando o canal abaixo para procurar mais' : undefined}
              action={
                <Button variant="ghost" size="sm" onClick={() => patch({ duration: 'any', unwatched: false, shown: PAGE_SIZE })}>
                  Limpar filtros
                </Button>
              }
            />
          ) : null}
          <VideosFooter
            d={d}
            matches={list.matches.length}
            visible={visible.length}
            query={view.q}
            loader={loader}
            onShowMore={() => patch({ shown: view.shown + PAGE_SIZE })}
            onLoaded={(added) => {
              patch({ shown: view.shown + added });
              reload();
            }}
          />
        </Stack>
      </Section>
    </Stack>
  );
}

interface VideoGroup {
  key: string;
  heading: string | null;
  topicId?: string;
  entries: { item: TelegramItemDto; index: number }[];
}

/** Agrupa os vídeos visíveis pelo cabeçalho de tópico: cada tópico vira um bloco com título e sua própria grade. */
function groupByHeading(visible: readonly TelegramItemDto[], headings: ChannelList<TelegramItemDto>['headings']): VideoGroup[] {
  const groups: VideoGroup[] = [];
  let current: VideoGroup | undefined;
  visible.forEach((item, index) => {
    const heading = headings.get(item.messageId);
    if (!current || (heading !== undefined && heading !== current.heading)) {
      current = { key: `${item.messageId}`, heading: heading ?? null, topicId: item.topicId ?? undefined, entries: [] };
      groups.push(current);
    }
    current.entries.push({ item, index });
  });
  return groups;
}
