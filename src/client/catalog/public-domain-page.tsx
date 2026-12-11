import { EmptyState, Grid, PageHeader, SearchField, Select, Skeleton } from '@juninmd/sonido';
import { RetryState } from '../ui/retry-state.tsx';
import { useEffect, useState } from 'react';
import {
  type ArchiveCollectionDto,
  type ArchiveMovieDto,
  type CommonsPublicDomainScope,
  type CommonsVideoDto,
  getArchiveCollections,
  type NasaVideoDto,
  type OpenPeertubeVideoDto,
  searchArchive,
  searchCommons,
  searchCommonsPublicDomain,
  searchNasa,
  searchOpenPeertube,
} from '../api/index.ts';
import { navigate } from '../app/router.ts';
import { Icon } from '../ui/icon.tsx';
import { PosterCard, type PosterCardProps } from '../ui/poster-card.tsx';
import { titlePath } from '../ui/title-link.ts';
import { interleaveShelves } from './public-domain-model.ts';
import { useLoad } from './use-load.ts';

/** Fonte combinada: Archive (todas as coleções) + filmes em PD do Commons + NASA. */
const ALL = 'all';
/** Busca livre no Commons: qualquer vídeo de licença livre, não só a categoria de domínio público. */
const COMMONS = 'commons';
const COMMONS_PD = 'commons-pd';
const COMMONS_PD_ALL = 'commons-pd-all';
const COMMONS_CC0 = 'commons-cc0';
const NASA = 'nasa';
/** PeerTube com licença Creative Commons ou domínio público declarada pelo autor (fora de `ALL`: nem tudo é domínio público). */
const PEERTUBE = 'peertube';
const FALLBACK_COLLECTIONS: ArchiveCollectionDto[] = [{ id: ALL, label: 'Todo o acervo da Archive' }];

const COMMONS_SCOPES: Record<string, CommonsPublicDomainScope> = {
  [COMMONS_PD]: 'films',
  [COMMONS_PD_ALL]: 'all',
  [COMMONS_CC0]: 'cc0',
};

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

const nasaItems = (items: NasaVideoDto[]): Item[] =>
  items.map((v) => ({
    key: `nasa:${v.nasaId}`,
    title: v.title,
    posterUrl: v.thumbnailUrl,
    meta: v.year ?? undefined,
    onClick: () => navigate(`/nasa/${encodeURIComponent(v.nasaId)}`),
  }));

const peertubeItems = (items: OpenPeertubeVideoDto[]): Item[] =>
  items.map((v) => ({
    key: `peertube:${v.host}:${v.uuid}`,
    title: v.name,
    posterUrl: v.thumbnailUrl,
    meta: v.license,
    onClick: () => navigate(`/peertube/${encodeURIComponent(v.host)}/${v.uuid}`),
  }));

const loadItems = async (source: string, q: string): Promise<Item[]> => {
  if (source === NASA) return nasaItems(await searchNasa(q));
  if (source === PEERTUBE) return peertubeItems(await searchOpenPeertube(q));
  if (source === COMMONS) return commonsItems(await searchCommons(q));
  const scope = COMMONS_SCOPES[source];
  if (scope) return commonsItems(await searchCommonsPublicDomain(q, scope));
  if (source !== ALL) return archiveItems((await searchArchive(q, source)).results);

  const [archive, commons, nasa] = await Promise.allSettled([
    searchArchive(q, ALL).then((data) => archiveItems(data.results)),
    searchCommonsPublicDomain(q, 'films').then(commonsItems),
    searchNasa(q).then(nasaItems),
  ]);
  // Uma fonte fora do ar ainda deixa as outras aparecerem; só falha se todas falharem.
  if (archive.status === 'rejected' && commons.status === 'rejected' && nasa.status === 'rejected') throw archive.reason;
  return interleaveShelves(
    archive.status === 'fulfilled' ? archive.value : [],
    commons.status === 'fulfilled' ? commons.value : [],
    nasa.status === 'fulfilled' ? nasa.value : [],
  );
};

const sourceName = (source: string): string => {
  if (source === NASA) return 'NASA';
  if (source === PEERTUBE) return 'PeerTube';
  if (source === COMMONS || COMMONS_SCOPES[source]) return 'Wikimedia Commons';
  return source === ALL ? 'Acervo' : 'Internet Archive';
};

function Shelf({ source, query }: { source: string; query: string }) {
  const { data, error, retry } = useLoad(() => loadItems(source, query), `${source}\n${query}`);
  if (error) return <RetryState title={`${sourceName(source)} indisponível agora`} onRetry={retry} />;
  if (!data) {
    // Um anúncio só: cada Skeleton do Sonido seria lido como "status" separado.
    return (
      <>
        <p role="status" className="sn-visually-hidden">
          Carregando acervo…
        </p>
        <Grid min="160px" gap="lg" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} media rows={2} label="Carregando acervo…" />
          ))}
        </Grid>
      </>
    );
  }
  if (data.length === 0) return <EmptyState icon={<Icon name="search" />} title="Nada encontrado nesse acervo" />;
  return (
    <Grid min="160px" gap="lg">
      {data.map(({ key, ...card }) => (
        <PosterCard key={key} {...card} />
      ))}
    </Grid>
  );
}

/** Acervo de domínio público e licença livre: Archive, Wikimedia Commons e NASA. */
export function PublicDomainPage() {
  const [collections, setCollections] = useState(FALLBACK_COLLECTIONS);
  const [source, setSource] = useState(ALL);
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    // Sem cancelamento, a resposta de uma montagem já desfeita ainda chegaria ao estado.
    let live = true;
    getArchiveCollections()
      .then((list) => live && setCollections(list))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  // Espera a pessoa parar de digitar antes de consultar a fonte.
  useEffect(() => {
    const t = setTimeout(() => setQuery(text.trim()), 350);
    return () => clearTimeout(t);
  }, [text]);
  const sources = [
    { key: ALL, label: 'Tudo (Archive + Commons + NASA)' },
    ...collections.filter((c) => c.id !== ALL).map((c) => ({ key: c.id, label: `Internet Archive · ${c.label}` })),
    { key: NASA, label: 'NASA · vídeos oficiais' },
    { key: PEERTUBE, label: 'PeerTube · Creative Commons e domínio público' },
    { key: COMMONS_PD, label: 'Wikimedia Commons · filmes em domínio público' },
    { key: COMMONS_PD_ALL, label: 'Wikimedia Commons · todo o domínio público' },
    { key: COMMONS_CC0, label: 'Wikimedia Commons · CC0' },
    { key: COMMONS, label: 'Wikimedia Commons · busca livre' },
  ];
  return (
    <>
      <PageHeader variant="plain"
        titleAs="h1"
        title="Domínio público"
        description="Longas, cinema mudo, film noir, animação, TV clássica, cinejornais, filmes do governo dos EUA, Prelinger, NASA e o domínio público da Wikimedia Commons. Sem chave de API; confira a licença mostrada em cada item."
      />
      {/* Muitas fontes numa fileira de chips viram parede de botões: uma lista de opções em toda largura de tela. */}
      <Select
        className="max-w-[320px]"
        label="Fonte do acervo"
        options={sources.map((s) => ({ value: s.key, label: s.label }))}
        value={source}
        onChange={setSource}
      />
      <div>
        <SearchField
          value={text}
          onChange={setText}
          label="Buscar no acervo"
          placeholder="Buscar no acervo (ex: Chaplin, terror, Lua)..."
          autoComplete="off"
        />
      </div>
      <Shelf source={source} query={query} />
    </>
  );
}
