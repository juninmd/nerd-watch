import { Card, Stack } from '@juninmd/sonido';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { TitleStreamsDto, TitleStreamsQuery } from '../api/stremio.ts';
import { currentRoute } from '../app/router.ts';
import { showToast } from '../app/state.ts';
import { getVideo, stopIfOnPage, stopIfOnPageIn } from '../player/player-dock.ts';
import { setSourceMenu } from '../player/player-sources.ts';
import { releaseTorrentPlayers } from '../player/torrent-player.tsx';
import { StreamsBrowser } from './streams-browser.tsx';
import { useProgressiveStreams } from './use-progressive-streams.ts';
import { StreamGroup, StreamGroupSkeleton } from './stream-group.tsx';
import { type AddonStreamGroup as Group, type AddonStreamItem as Stream, findAddonStream } from './stream-lookup.ts';
import { type PlayState, StreamPlayer, type StreamView } from './stream-player.tsx';
import { STREAM_PREVIEW } from './stream-preview.ts';
import { nextPlayable, sourceOptions } from './stream-switch.ts';

export interface StreamPick {
  addonId: string;
  index: number;
}

export interface StreamsPanelProps extends StreamView {
  dto: TitleStreamsDto;
  /** Onde o vídeo/torrent aparece (portal). Sem ele, o painel cria um slot no topo (caso do episódio). */
  playerHost?: HTMLElement | null;
  /** Quem chama assume o clique (ex.: abrir o player dedicado); `true` = não tocar aqui. */
  onPick?: (group: Group, stream: Stream) => boolean;
  /** Fonte tocada sozinha ao montar ou ao trocar o `dto` (escolha automática do player dedicado). */
  autoPlay?: StreamPick | null;
  /**
   * Muda = outro título/episódio: limpa o player e a lista aberta. Sem ele, cada `dto` novo conta como troca.
   * Com ele, fontes que chegam depois (addon lento) entram na lista sem parar o vídeo que já toca.
   */
  resetKey?: string;
  /** Addons que ainda não responderam: cada um aparece como esqueleto até a resposta chegar. */
  /** Lista que cresce com a carga progressiva: `dto` novo não derruba o vídeo (quem chama remonta ao trocar de título). */
  keepOnUpdate?: boolean;
  pending?: ReadonlyArray<{ addonId: string; name: string }>;
}

/** Um embed de YouTube por tela: o iframe não passa pelo player global, então tocar em outro painel fecha este. */
let clearActiveEmbed: (() => void) | null = null;

const posOf = (group: Group, index: number): number => group.streams.findIndex((s) => s.index === index);

/**
 * Lista os streams de todos os addons e toca no mesmo player do app: URL/YouTube embutidos e
 * `infoHash` no motor P2P local (o servidor reconsulta o addon pela posição, nunca pelo cliente).
 */
export function StreamsPanel({ dto, playerHost, onPick, autoPlay, resetKey, pending, keepOnUpdate, ...view }: StreamsPanelProps) {
  const [play, setPlay] = useState<PlayState | null>(null);
  const [playing, setPlaying] = useState<StreamPick | null>(null);
  /** Grupos com lista longa abertos pelo usuário; some quando chega outro `dto` (troca de episódio/título). */
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const key: unknown = keepOnUpdate ? 'keep' : (resetKey ?? dto);
  const [shownKey, setShownKey] = useState(key);
  const seq = useRef(0);
  /** Fontes que já falharam neste episódio (plano B não volta nelas). */
  const tried = useRef<StreamPick[]>([]);
  const slot = useRef<HTMLElement | null>(null);

  if (shownKey !== key) {
    setShownKey(key);
    tried.current = [];
    setPlay(null);
    setPlaying(null);
    setExpanded(new Set());
  }

  const clearMyEmbed = useCallback(() => setPlay((p) => (p?.kind === 'embed' ? null : p)), []);
  useEffect(
    () => () => {
      if (clearActiveEmbed === clearMyEmbed) clearActiveEmbed = null;
    },
    [clearMyEmbed],
  );

  // O vídeo global pode estar dentro do slot: sair da tela ou trocar o slot não pode deixá-lo tocando órfão.
  const slotRef = useCallback((node: HTMLElement | null) => {
    slot.current = node;
    if (!node) return;
    return () => {
      stopIfOnPageIn(node);
      releaseTorrentPlayers(node);
    };
  }, []);

  const start = (g: Group, s: Stream, startAt: number | null = null) => {
    stopIfOnPage();
    if (clearActiveEmbed !== clearMyEmbed) clearActiveEmbed?.();
    // Sem escopo de propósito: começar uma fonte fecha qualquer torrent da tela (um player por vez).
    releaseTorrentPlayers();
    const id = ++seq.current;
    const pick = { addonId: g.addonId, index: s.index };
    // Aviso do addon (token/cache/limite) não é conteúdo; URL ausente não tem o que tocar.
    if (s.kind === 'error' || (s.kind !== 'torrent' && !s.url)) {
      setPlay(null);
      setPlaying(null);
      return;
    }
    if (s.kind === 'youtube' && s.url) {
      clearActiveEmbed = clearMyEmbed;
      setPlay({ id, kind: 'embed', url: s.url });
    } else {
      setPlay({ id, kind: s.kind === 'torrent' ? 'torrent' : 'inline', group: g, stream: s, startAt });
    }
    setPlaying(pick);
  };

  const activate = (g: Group, s: Stream) => {
    if (onPick?.(g, s)) return;
    start(g, s);
  };

  useEffect(() => {
    if (!autoPlay) return;
    const found = findAddonStream(dto, autoPlay.addonId, autoPlay.index);
    if (!found) return;
    // Escondido na prévia: abre a lista do addon para o cartão tocando ficar visível.
    if (posOf(found.group, found.stream.index) >= STREAM_PREVIEW) setExpanded((prev) => new Set(prev).add(found.group.addonId));
    activate(found.group, found.stream);
  }, [key]);

  // Leva o foco (e a rolagem) para onde o vídeo apareceu: o botão está na outra coluna ou em outra linha.
  useEffect(() => {
    if (!play || play.kind === 'unsupported') return;
    slot.current?.focus({ preventScroll: true });
    slot.current?.scrollIntoView({ block: 'nearest' });
  }, [play]);

  // Player do episódio (com `resetKey`): fonte que o navegador não toca passa para a próxima no mesmo segundo,
  // como o stream-goat; cada uma é tentada uma vez só.
  const switchTo = (pick: StreamPick, reason: string | null) => {
    const found = findAddonStream(dto, pick.addonId, pick.index);
    if (!found) return false;
    const at = getVideo()?.currentTime ?? null;
    if (reason) showToast(reason);
    start(found.group, found.stream, at && at > 1 ? at : null);
    return true;
  };
  const fallBack = (failed: StreamPick): boolean => {
    tried.current = [...tried.current, failed];
    const next = nextPlayable(dto, failed, tried.current);
    return next ? switchTo(next, 'Fonte não tocou aqui; tentando a próxima.') : false;
  };

  // Menu "Fonte" da barra do player: só no player do episódio, que é dono do palco.
  useEffect(() => {
    if (!resetKey) return;
    const options = sourceOptions(dto, playing);
    setSourceMenu(options.length > 1 ? { options, select: (o) => switchTo(o, null) } : null);
  }, [dto, playing, resetKey]);
  useEffect(() => () => setSourceMenu(null), []);

  const toggle = (addonId: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(addonId)) next.add(addonId);
      return next;
    });

  const slotEl = (
    <section className="stream-slot" ref={slotRef} tabIndex={-1} aria-label="Player do stream">
      {play && (
        <StreamPlayer
          key={play.id}
          state={play}
          view={view}
          onUnsupported={() => {
            if (resetKey && playing && fallBack(playing)) return;
            setPlay((p) => (p?.id === play.id ? { id: play.id, kind: 'unsupported' } : p));
          }}
          onRelease={(id) => setPlay((p) => (p?.id === id ? null : p))}
        />
      )}
    </section>
  );

  return (
    <Stack gap="md">
      {playerHost ? createPortal(slotEl, playerHost) : slotEl}
      {dto.addons.map((g) => (
        <StreamGroup
          key={g.addonId}
          group={g}
          expanded={expanded.has(g.addonId)}
          onToggle={() => toggle(g.addonId)}
          onPlay={(s) => activate(g, s)}
          playingIndex={playing?.addonId === g.addonId ? playing.index : null}
        />
      ))}
      {pending?.map((a) => (
        <StreamGroupSkeleton key={a.addonId} name={a.name} />
      ))}
    </Stack>
  );
}

export interface TitleStreamsProps {
  query: TitleStreamsQuery;
  title: string;
  posterUrl: string | null;
  /** Coluna principal do título: o vídeo não cabe no cartão lateral. */
  playerHost?: HTMLElement | null;
}

/** Addons só de streams não têm catálogo: os streams entram aqui, a partir do IMDb do título. Sem addon de stream, o card some. */
export function TitleStreams({ query, title, posterUrl, playerHost }: TitleStreamsProps) {
  // Chave por valor: quem chama costuma montar a consulta inline, e a identidade nova não pode refazer a busca.
  const load = useProgressiveStreams(query);
  // Sem addon instalado (ou TMDB fora) não há o que avisar: o card segue oculto.
  if (load.status === 'error' || (load.status === 'ready' && load.collected.addons.length === 0 && load.collected.dto.addons.length === 0)) return null;
  return (
    <Card id="streams-card">
      <h3>Streams dos addons</h3>
      <StreamsBrowser
        load={load}
        title={title}
        posterUrl={posterUrl}
        route={currentRoute().path}
        playerHost={playerHost ?? null}
        captions={{
          query: title,
          ...(query.tmdbId ? { tmdbId: query.tmdbId } : {}),
          ...(query.imdbId ? { imdbId: query.imdbId } : {}),
          mediaType: query.mediaType,
          season: query.season ?? null,
          episode: query.episode ?? null,
        }}
      />
    </Card>
  );
}
