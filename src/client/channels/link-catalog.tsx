import { Button, Stack, Text } from '@juninmd/sonido';
import { useState } from 'react';
import { addToLibrary, getTvmazeTitle } from '../api/index.ts';
import { searchTvmazeShows, type TvmazeShowSummary } from '../api/tvmaze.ts';

interface Props {
  /** Texto da busca (o título que o nome do vídeo sugere, ou o que o usuário digitou). */
  query: string;
  year: number | null;
  /** Série já está na biblioteca com os episódios: devolve o id do título para o diálogo vincular. */
  onAdded: (titleId: string) => void;
  onError: (message: string) => void;
}

/**
 * Fase 2 do vínculo (ADR 0003): a série ainda não está na biblioteca. A busca só roda quando o usuário pede, e nada é
 * vinculado sem ele escolher: abrir a ficha da TVmaze grava título e episódios, e a série entra como "quero ver".
 */
export function LinkCatalog({ query, year, onAdded, onError }: Props) {
  const [results, setResults] = useState<TvmazeShowSummary[] | null>(null);
  const [busy, setBusy] = useState<number | 'search' | null>(null);

  const search = () => {
    setBusy('search');
    searchTvmazeShows(query.trim())
      .then((res) => setResults(res.results.slice(0, 6)))
      .catch(() => onError('Não foi possível buscar no catálogo agora'))
      .finally(() => setBusy(null));
  };

  const pick = (show: TvmazeShowSummary) => {
    setBusy(show.id);
    getTvmazeTitle(String(show.id))
      .then(async (detail) => {
        await addToLibrary({ source: 'tvmaze', sourceId: detail.sourceId, mediaType: 'tv', title: detail.title, overview: detail.overview ?? undefined, posterPath: detail.posterUrl, releaseDate: detail.premiered, voteAverage: detail.voteAverage, watchStatus: 'want' });
        onAdded(detail.titleId);
      })
      .catch((err: unknown) => {
        onError(err instanceof Error ? err.message : 'Não foi possível adicionar a série agora');
        setBusy(null);
      });
  };

  return (
    <Stack gap="sm">
      <Button variant="ghost" size="sm" onClick={search} loading={busy === 'search'} disabled={!query.trim() || busy !== null}>
        {`Buscar “${query.trim() || '…'}” no catálogo`}
      </Button>
      {results?.length === 0 && <Text as="p" tone="dim">Nenhuma série com esse nome no catálogo.</Text>}
      {results?.map((show) => (
        <Button key={show.id} variant="ghost" size="sm" disabled={busy !== null} loading={busy === show.id} onClick={() => pick(show)} aria-label={`Adicionar ${show.name}${show.year ? ` (${show.year})` : ''} e vincular`}>
          {`${show.name}${show.year ? ` (${show.year})` : ''}${year !== null && show.year === String(year) ? ' · mesmo ano do nome' : ''} · adicionar e vincular`}
        </Button>
      ))}
    </Stack>
  );
}
