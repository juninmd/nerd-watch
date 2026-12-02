import { Button, Grid } from '@juninmd/sonido';
import { getManualTitle } from '../api/manual-titles.ts';
import { openManualTitleDialog } from '../library/manual-title-dialog.tsx';
import { StatusActions } from '../library/status-actions.tsx';
import { BackLink } from '../ui/back.tsx';
import { Icon } from '../ui/icon.tsx';
import { SideCard } from './side-card.tsx';
import { TitleError, TitleSkeleton } from './title-error.tsx';
import { TitleHero } from './title-hero.tsx';
import { useLoad } from './use-load.ts';

/** Ficha de um título adicionado à mão: os dados vêm da pessoa, então dá para editar aqui. */
export function ManualTitle({ id }: { id: string }) {
  const { data: d, error, retry, reload } = useLoad(() => getManualTitle(id), id);
  if (error) return <TitleError onRetry={retry} />;
  if (!d) return <TitleSkeleton />;
  const year = d.title.releaseDate?.slice(0, 4) ?? null;
  return (
    <div>
      <BackLink href="#/library" label="Voltar" useHistory />
      <TitleHero
        title={d.title.title}
        posterUrl={d.title.posterUrl}
        meta={[d.title.mediaType === 'tv' ? 'Série' : 'Filme', year, 'adicionado à mão']}
        overview={d.overview}
        actions={
          <Button
            variant="ghost"
            iconStart={<Icon name="sliders" size="sm" />}
            onClick={() =>
              openManualTitleDialog({
                sourceId: id,
                initial: {
                  title: d.title.title,
                  mediaType: d.title.mediaType,
                  year: year ? Number(year) : null,
                  overview: d.overview,
                  posterUrl: d.title.posterUrl,
                },
                onSaved: reload,
              })
            }
          >
            Editar
          </Button>
        }
      />
      <Grid min="320px" max={2} gap="xl" className="xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div />
        <div>
          <SideCard title="Sua lista">
            <StatusActions
              titleId={d.titleId}
              entryId={d.id}
              watchStatus={d.watchStatus}
              rating={d.rating}
              rewatchCount={d.rewatchCount}
              tags={d.tags}
              onChange={reload}
            />
          </SideCard>
        </div>
      </Grid>
    </div>
  );
}
