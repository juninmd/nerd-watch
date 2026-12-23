import { Button } from '@juninmd/sonido';
import { useState } from 'react';
import { addonItemPath } from '../addons/addon-links.ts';
import { type AddonSearchHitDto, addToLibrary, type CatalogSource, type SearchResultDto } from '../api/index.ts';
import { navigate } from '../app/router.ts';
import { showToast } from '../app/state.ts';
import { Icon } from '../ui/icon.tsx';
import { PosterCard } from '../ui/poster-card.tsx';
import { titlePath } from '../ui/title-link.ts';
import { type AddActionState, addAction } from './search-add-action.ts';

/** Selo da fonte: tmdb usa o tipo (filme/série); as demais fontes dizem de onde vem. */
const SOURCE_LABEL: Partial<Record<CatalogSource, string>> = {
  archive: 'domínio público',
  tvmaze: 'série · TVmaze',
  anilist: 'anime · AniList',
};

/** Linha sob o título: fonte e ano (a nota vai no selo do pôster). Sem DOM: testável. */
export const resultMeta = (r: Pick<SearchResultDto, 'source' | 'mediaType' | 'releaseDate'>): string =>
  [SOURCE_LABEL[r.source] ?? (r.mediaType === 'tv' ? 'série' : 'filme'), r.releaseDate?.slice(0, 4)]
    .filter(Boolean)
    .join(' · ');

/** O catálogo guarda o caminho da TMDB sem o prefixo de tamanho; o acervo guarda a URL inteira. */
export const posterPathOf = (r: SearchResultDto): string | null | undefined =>
  r.source === 'archive' ? r.posterUrl : r.posterUrl?.replace(/^https:\/\/image\.tmdb\.org\/t\/p\/w\d+/, '');

/** Cartão de resultado do catálogo, com "adicionar" sem sair da busca. */
export function ResultCard({ r }: { r: SearchResultDto }) {
  // Já na biblioteca: começa como "adicionado", então o botão não oferece de novo o que a pessoa já tem.
  const [state, setState] = useState<AddActionState>(r.libraryStatus ? 'added' : 'idle');
  const year = r.releaseDate?.slice(0, 4);
  const action = addAction(year ? `${r.title} (${year})` : r.title, state);
  const add = () => {
    if (action.disabled) return;
    setState('busy');
    addToLibrary({
      source: r.source,
      sourceId: r.sourceId,
      mediaType: r.mediaType,
      title: r.title,
      overview: r.overview,
      posterPath: posterPathOf(r),
      releaseDate: r.releaseDate,
      voteAverage: r.voteAverage,
    })
      .then(() => {
        setState('added');
        showToast(`"${r.title}" adicionado à sua lista`);
      })
      .catch(() => {
        setState('idle');
        showToast('Não foi possível adicionar');
      });
  };
  return (
    <div className="relative">
      <PosterCard
        className="w-full"
        title={r.title}
        posterUrl={r.posterUrl}
        meta={resultMeta(r)}
        status={r.libraryStatus}
        score={r.voteAverage}
        isPublicDomain={r.source === 'archive'}
        onClick={() => navigate(titlePath(r.source, r.source === 'archive' ? '_' : r.mediaType, r.sourceId))}
      />
      <Button
        className="absolute top-[var(--sn-space-2)] right-[var(--sn-space-2)] z-2"
        variant={state === 'added' ? 'primary' : 'secondary'}
        size="icon"
        loading={state === 'busy'}
        aria-disabled={action.disabled || undefined}
        aria-label={action.label}
        title={state === 'added' ? 'Na sua biblioteca' : 'Adicionar à biblioteca'}
        onClick={add}
      >
        <Icon name={action.icon} size="sm" />
      </Button>
    </div>
  );
}

/** Item de catálogo de addon: abre na tela do addon. */
export function AddonHitCard({ r }: { r: AddonSearchHitDto }) {
  return (
    <PosterCard
      title={r.name}
      posterUrl={r.poster}
      meta={[r.addonName, r.year].filter(Boolean).join(' · ')}
      onClick={() => navigate(addonItemPath(r.addonId, r.type, r.id))}
    />
  );
}
