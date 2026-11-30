import { EmptyState, SearchField, Select, Skeleton } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import {
  type ArchiveCollectionDto,
  type ArchiveMovieDto,
  type CommonsVideoDto,
  getArchiveCollections,
  searchArchive,
  searchCommons,
  searchCommonsPublicDomain,
} from '../api/index.ts';
import { navigate } from '../app/router.ts';
import { Icon } from '../ui/icon.tsx';
import { PosterCard, type PosterCardProps } from '../ui/poster-card.tsx';
import { titlePath } from '../ui/title-link.ts';
import { interleaveShelf } from './public-domain-model.ts';
import { useLoad } from './use-load.ts';

/** Fonte combinada: Archive (todas as coleções) + filmes em domínio público do Commons. */
const ALL = 'all';
/** Busca livre no Commons: qualquer vídeo de licença livre, não só a categoria de domínio público. */
const COMMONS = 'commons';
/** Categoria "Films in the public domain" do Commons, com as subcategorias. */
const COMMONS_PD = 'commons-pd';
const FALLBACK_COLLECTIONS: ArchiveCollectionDto[] = [{ id: ALL, label: 'Todo o acervo da Archive' }];

type Item = PosterCardProps & { key: string };

const archiveItems = (items: ArchiveMovieDto[]): Item[] =>
  items.map((m) => ({
    key: `archive:${m.identifier}`,
    title: m.title,
    posterUrl: m.thumbnailUrl,
    meta: m.year ?? undefined,
    onClick: () => navigate(titlePath('archive', '_', m.identifier)),
  }));

const commonsItems = (items: CommonsVideoDto[]): Item[] =>
  items.map((v) => ({
    key: `commons:${v.title}`,
    title: v.name,
    posterUrl: v.thumbnailUrl,
    meta: v.license,
    onClick: () => navigate(`/commons/${encodeURIComponent(v.title)}`),
  }));

const loadItems = async (source: string, q: string): Promise<Item[]> => {
  if (source === COMMONS) return commonsItems(await searchCommons(q));
  if (source === COMMONS_PD) return commonsItems(await searchCommonsPublicDomain(q));
  if (source !== ALL) return archiveItems((await searchArchive(q, source)).results);

  const [archive, commons] = await Promise.allSettled([
    searchArchive(q, ALL).then((data) => archiveItems(data.results)),
    searchCommonsPublicDomain(q).then(commonsItems),
  ]);
  // Uma fonte fora do ar ainda deixa a outra aparecer; só falha se as duas falharem.
  if (archive.status === 'rejected' && commons.status === 'rejected') throw archive.reason;
  return interleaveShelf(archive.status === 'fulfilled' ? archive.value : [], commons.status === 'fulfilled' ? commons.value : []);
};

function Shelf({ source, query }: { source: string; query: string }) {
  const { data, error } = useLoad(() => loadItems(source, query), `${source}\n${query}`);
  if (error) {
    const name = source === COMMONS || source === COMMONS_PD ? 'Wikimedia Commons' : source === ALL ? 'Acervo' : 'Internet Archive';
    return <EmptyState icon={<Icon name="alert" />} title={`${name} indisponível agora`} />;
  }
  if (!data) {
    return (
      <div className="grid">
        {Array.from({ length: 12 }, (_, i) => (
          <Skeleton key={i} media rows={2} label="Carregando acervo…" />
        ))}
      </div>
    );
  }
  if (data.length === 0) return <EmptyState icon={<Icon name="search" />} title="Nada encontrado nesse acervo" />;
  return (
    <div className="grid">
      {data.map(({ key, ...card }) => (
        <PosterCard key={key} {...card} />
      ))}
    </div>
  );
}

/** Acervo de domínio público e licença livre: coleções do Internet Archive e vídeos da Wikimedia Commons. */
export function PublicDomainPage() {
  const [collections, setCollections] = useState(FALLBACK_COLLECTIONS);
  const [source, setSource] = useState(ALL);
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    getArchiveCollections()
      .then(setCollections)
      .catch(() => undefined);
  }, []);
  // Espera a pessoa parar de digitar antes de consultar a fonte.
  useEffect(() => {
    const t = setTimeout(() => setQuery(text.trim()), 350);
    return () => clearTimeout(t);
  }, [text]);
  const sources = [
    { key: ALL, label: 'Tudo (Archive + Commons)' },
    ...collections.filter((c) => c.id !== ALL).map((c) => ({ key: c.id, label: `Internet Archive · ${c.label}` })),
    { key: COMMONS_PD, label: 'Wikimedia Commons · filmes em domínio público' },
    { key: COMMONS, label: 'Wikimedia Commons · busca livre' },
  ];
  return (
    <div>
      <h1 className="view-title">Domínio público</h1>
      <p className="view-subtitle">
        Longas, cinema mudo, film noir, animação, TV clássica, cinejornais, filmes do governo dos EUA, Prelinger e NASA, mais os
        filmes em domínio público da Wikimedia Commons. Sem chave de API; confira a licença mostrada em cada item.
      </p>
      {/* Muitas fontes numa fileira de chips viram parede de botões: uma lista de opções em toda largura de tela. */}
      <Select
        className="pd-select"
        label="Fonte do acervo"
        options={sources.map((s) => ({ value: s.key, label: s.label }))}
        value={source}
        onChange={setSource}
      />
      <div className="chip-row pd-search">
        <SearchField
          className="grow"
          value={text}
          onChange={setText}
          label="Buscar no acervo"
          placeholder="Buscar no acervo (ex: Chaplin, terror, faroeste)..."
          autoComplete="off"
        />
      </div>
      <Shelf source={source} query={query} />
    </div>
  );
}
