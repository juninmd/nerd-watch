import { Button, Dialog, RadioGroup, SearchField, Stack, Text, TextField } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { type LibraryItemDto, linkTelegramItem, listLibrary, type TelegramItemLinkDto, unlinkTelegramItem } from '../api/index.ts';
import { showToast } from '../app/state.ts';
import { openDialog } from './open-dialog.tsx';
import { LinkCatalog } from './link-catalog.tsx';
import type { LinkHint } from './link-hint.ts';
import { normalizeSearch } from './telegram-items.ts';
import { episodeLabel } from '../../shared/episode-label.ts';

const linkedEpisodes = (l: TelegramItemLinkDto): string => `${episodeLabel(l.seasonNumber, l.episodeNumber)}${l.episodeEnd ? `–${l.episodeEnd}` : ''}`;

/** Só pôster https: a lista do canal não carrega imagem de origem arbitrária. */
const safePoster = (url: string | null): string | undefined => (url && /^https:\/\/[^\s'"()\\<>]+$/.test(url) ? url : undefined);

/**
 * Selo do vínculo na lista do canal: confirmado (com o pôster e o nome do título) ou sugestão para confirmar.
 * A confiança aparece só na sugestão, em texto: o usuário decide com a informação na frente.
 */
export function LinkBadge({ link }: { link: TelegramItemLinkDto | null }) {
  if (!link) return null;
  const name = link.title ?? 'título da biblioteca';
  const src = safePoster(link.posterUrl);
  const pct = link.confidence === null ? '' : ` (${Math.round(link.confidence * 100)}%)`;
  return (
    <Stack direction="row" align="center" gap="sm" wrap>
      {src && <img src={src} alt="" loading="lazy" width={36} height={54} />}
      {link.status === 'linked' ? (
        <Text tone="success">
          Vinculado · {name} · {linkedEpisodes(link)}
        </Text>
      ) : (
        <Text tone="dim">
          Sugerido{pct}: {name} · {linkedEpisodes(link)}, confirme
        </Text>
      )}
    </Stack>
  );
}

export interface LinkDialogOptions {
  channelId: string;
  messageId: string;
  current: TelegramItemLinkDto | null;
  /** O que o nome do vídeo sugere (série, temporada, episódio): pré-preenche o diálogo e liga a busca no catálogo. */
  hint?: LinkHint | null;
  onDone: () => void;
}

/** Só séries da biblioteca entram na lista, porque o servidor recusa qualquer outro título. */
function LinkDialog({ opts, onClose }: { opts: LinkDialogOptions; onClose: () => void }) {
  const [series, setSeries] = useState<LibraryItemDto[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [q, setQ] = useState(opts.hint?.title ?? '');
  const [selected, setSelected] = useState(opts.current?.titleId ?? '');
  const [season, setSeason] = useState(String(opts.current?.seasonNumber ?? opts.hint?.season ?? 1));
  const [episode, setEpisode] = useState(String(opts.current?.episodeNumber ?? opts.hint?.episode ?? 1));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    listLibrary()
      .then((res) => {
        if (alive) setSeries(res.items.filter((it) => it.title.mediaType === 'tv'));
      })
      .catch(() => {
        if (alive) setLoadFailed(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const finish = () => {
    onClose();
    opts.onDone();
  };

  const saveWith = (titleId: string) => {
    const seasonNumber = Number(season);
    const episodeNumber = Number(episode);
    if (season.trim() === '' || episode.trim() === '' || !titleId || !Number.isInteger(seasonNumber) || seasonNumber < 0 || !Number.isInteger(episodeNumber) || episodeNumber < 1) {
      setError('Informe a temporada (0 a 999) e o episódio (1 a 9999).');
      return;
    }
    setBusy(true);
    setError('');
    linkTelegramItem(opts.channelId, opts.messageId, { titleId, seasonNumber, episodeNumber })
      .then(finish)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'não foi possível vincular agora');
        setBusy(false);
      });
  };

  const save = () => saveWith(selected);

  const clear = () => {
    setBusy(true);
    unlinkTelegramItem(opts.channelId, opts.messageId)
      .then(finish)
      .catch(() => {
        setBusy(false);
        showToast('Não foi possível remover o vínculo agora');
      });
  };

  const words = normalizeSearch(q).split(' ').filter(Boolean);
  const matches = (series ?? []).filter((it) => words.every((w) => normalizeSearch(it.title.title).includes(w)));
  const footer = (
    <>
      <Button variant="primary" onClick={save} disabled={!selected} loading={busy}>
        Vincular
      </Button>
      {opts.current && (
        <Button variant="ghost" onClick={clear} disabled={busy}>
          Sem vínculo
        </Button>
      )}
      <Button variant="ghost" onClick={onClose}>
        Cancelar
      </Button>
    </>
  );
  return (
    <Dialog open onClose={onClose} title="Vincular a um título" description="Escolha uma série da sua biblioteca e o episódio que este vídeo mostra." footer={footer}>
      <SearchField label="Buscar na biblioteca" value={q} onChange={setQ} autoFocus autoComplete="off" />
      <Stack gap="sm">
        {loadFailed ? (
          <Text as="p" tone="dim">Não foi possível carregar a biblioteca agora</Text>
        ) : series === null ? (
          <Text as="p" tone="dim">carregando…</Text>
        ) : matches.length ? (
          <RadioGroup label="Séries da biblioteca" value={selected} onChange={setSelected} options={matches.map((it) => ({ value: it.titleId, label: it.title.title }))} />
        ) : (
          <Text as="p" tone="dim">{series.length === 0 ? 'Nenhuma série na sua biblioteca ainda. Adicione a série primeiro.' : 'Nenhuma série com esse nome na biblioteca.'}</Text>
        )}
      </Stack>
      <Stack direction="row" align="start" gap="sm" wrap>
        <TextField label="Temporada" type="number" min={0} max={999} inputMode="numeric" value={season} onChange={(e) => setSeason(e.target.value)} />
        <TextField label="Episódio" type="number" min={1} max={9999} inputMode="numeric" value={episode} onChange={(e) => setEpisode(e.target.value)} />
      </Stack>
      {opts.hint && (
        <LinkCatalog query={q} year={opts.hint.year} onAdded={saveWith} onError={setError} />
      )}
      {opts.hint?.seasonAssumed && <Text as="p" tone="dim">O nome do vídeo não diz a temporada: confira antes de vincular.</Text>}
      <Text as="p" tone="danger" role="alert">
        {error}
      </Text>
    </Dialog>
  );
}

/** Abre o diálogo de vínculo; o foco volta a quem abriu ao fechar. */
export const openLinkDialog = (opts: LinkDialogOptions): void => openDialog((close) => <LinkDialog opts={opts} onClose={close} />);
