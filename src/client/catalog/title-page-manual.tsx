import { Button } from '@juninmd/sonido';
import { getManualTitle } from '../api/manual-titles.ts';
import { openManualTitleDialog } from '../library/manual-title-dialog.tsx';
import { Icon } from '../ui/icon.tsx';
import { MyListButton } from './my-list-button.tsx';
import { TitleError, TitleSkeleton } from './title-error.tsx';
import { TitleScreen } from './title-screen.tsx';
import { useLoad } from './use-load.ts';

/** Ficha de um título adicionado à mão: os dados vêm da pessoa, então dá para editar aqui. */
export function ManualTitle({ id }: { id: string }) {
  const { data: d, error, retry, reload } = useLoad(() => getManualTitle(id), id);
  if (error) return <TitleError onRetry={retry} />;
  if (!d) return <TitleSkeleton />;
  const { title, mediaType, posterUrl, releaseDate } = d.title;
  const year = releaseDate?.slice(0, 4) ?? null;
  const edit = () =>
    openManualTitleDialog({
      sourceId: id,
      initial: { title, mediaType, year: year ? Number(year) : null, overview: d.overview, posterUrl },
      onSaved: reload,
    });
  return (
    <TitleScreen
      title={title}
      posterUrl={posterUrl}
      facts={[mediaType === 'tv' ? 'Série' : 'Filme', year, 'adicionado à mão']}
      synopsis={d.overview}
      actions={
        <>
          <MyListButton
            titleId={d.titleId}
            entry={{ id: d.id, watchStatus: d.watchStatus, rating: d.rating, rewatchCount: d.rewatchCount, tags: d.tags ?? [] }}
            onChange={reload}
          />
          <Button variant="ghost" size="lg" iconStart={<Icon name="sliders" size="sm" />} onClick={edit}>
            Editar
          </Button>
        </>
      }
    />
  );
}
