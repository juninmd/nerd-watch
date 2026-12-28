import { Artwork, Button } from '@juninmd/sonido';
import { useState } from 'react';
import { addToLibrary, type AddToLibraryInput } from '../api/library.ts';
import { invalidatePaletteData } from '../app/command-palette.ts';
import { showToast } from '../app/state.ts';
import { useTitleLogo } from '../catalog/use-title-logo.ts';
import { mediaUrl } from '../platform/tauri.ts';
import { EMBED_SANDBOX } from '../player/watch-embed.ts';
import { BillboardCopy, BillboardImage } from '../ui/billboard.tsx';
import { Icon } from '../ui/icon.tsx';
import type { FeaturedItem } from './home-billboard-model.ts';
import { trendingToLibrary } from './trending-model.ts';
import { setPreviewPref, useTrailerPreview } from './use-trailer-preview.ts';

/** Guarda um título em alta em "quero ver" sem sair do Início. */
function MyListButton({ input }: { input: AddToLibraryInput }) {
  const [state, setState] = useState<'idle' | 'busy' | 'added'>('idle');
  const add = () => {
    setState('busy');
    addToLibrary(input)
      .then(() => {
        invalidatePaletteData();
        setState('added');
        showToast(`${input.title} entrou na sua lista`);
      })
      .catch((err: unknown) => {
        setState('idle');
        showToast(err instanceof Error ? err.message : 'Não foi possível adicionar');
      });
  };
  // `aria-disabled` em vez de `disabled`: o botão que acabou de ser clicado não pode perder o foco.
  return (
    <Button variant="secondary" size="lg" aria-disabled={state !== 'idle' || undefined} iconStart={<Icon name={state === 'added' ? 'check' : 'plus'} size="sm" pop={state === 'added'} />} onClick={state === 'idle' ? add : undefined}>
      {state === 'added' ? 'Na sua lista' : 'Minha lista'}
    </Button>
  );
}

/**
 * Destaque do Início: um título em cena e as miniaturas para trocar. A troca é sempre manual: carrossel que gira
 * sozinho tira da pessoa o que ela estava lendo.
 */
export function HomeBillboard({ items, fractions }: { items: readonly FeaturedItem[]; fractions: ReadonlyMap<string, number> }) {
  const [index, setIndex] = useState(0);
  const active = Math.min(index, Math.max(0, items.length - 1));
  const item = items[active];
  const preview = useTrailerPreview(item?.trailer ?? null);
  const logo = useTitleLogo(item?.logo ?? null);
  // Reserva o espaço enquanto a lista chega: sem isso, tudo abaixo pula quando o destaque aparece.
  if (!item) return <div className="billboard" data-size="home" aria-hidden="true" />;
  const seen = fractions.get(item.key);
  const toList = item.trending ? trendingToLibrary(item.trending) : null;
  const art = item.backdrop ? 'wide' : item.poster ? 'poster' : 'none';
  return (
    <section className="billboard" data-size="home" data-art={art} aria-label="Em destaque">
      <div className="billboard__art" aria-hidden="true">
        {items.map((it, i) => {
          const src = it.backdrop ?? it.poster;
          return src && <BillboardImage key={it.key} src={src} soft={!it.backdrop} active={i === active} priority={i === 0} />;
        })}
        {preview.src && (
          <iframe
            key={preview.src}
            src={preview.src}
            title="Prévia muda do trailer"
            tabIndex={-1}
            sandbox={EMBED_SANDBOX}
            allow="autoplay; encrypted-media"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        )}
      </div>
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {active + 1} de {items.length}: {item.title}
      </span>
      <div className="billboard__main">
        {!item.backdrop && item.poster && (
          <div className="billboard__poster">
            <Artwork title={item.title} src={mediaUrl(item.poster)} ratio="poster" decorative />
          </div>
        )}
        <BillboardCopy
          key={item.key}
          titleAs="h2"
          title={item.title}
          logo={logo}
          kicker={
            <>
              {item.trending && <Icon name="flame" size="sm" />}
              {item.kicker}
            </>
          }
          facts={item.facts}
          synopsis={item.synopsis}
          progress={seen ? { value: seen, label: `${Math.round(seen * 100)}% deste episódio` } : null}
          actions={
            <>
              <Button variant="primary" size="lg" href={`#${item.play.path}`} iconStart={<Icon name="play" />}>
                {item.play.label}
              </Button>
              {item.details && (
                <Button variant="secondary" size="lg" href={`#${item.details}`}>
                  Detalhes
                </Button>
              )}
              {toList && <MyListButton input={toList} />}
              {item.trailer && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-pressed={preview.enabled}
                  aria-label="Prévia do trailer"
                  title={preview.enabled ? 'Desligar a prévia do trailer' : 'Ligar a prévia do trailer'}
                  onClick={() => setPreviewPref(!preview.enabled)}
                >
                  <Icon name={preview.enabled ? 'eye' : 'eyeOff'} size="sm" />
                </Button>
              )}
            </>
          }
        />
      </div>
      {items.length > 1 && (
        <section className="billboard__picker" aria-label="Trocar o destaque">
          {items.map((it, i) => {
            const src = it.backdrop ?? it.poster;
            return (
              <button key={it.key} type="button" className="billboard__pick" aria-pressed={i === active} onClick={() => setIndex(i)}>
                {src ? (
                  <img src={mediaUrl(src)} alt="" width={320} height={180} loading="lazy" decoding="async" />
                ) : (
                  <span className="billboard__pick-fallback" aria-hidden="true">
                    {it.title.slice(0, 1)}
                  </span>
                )}
                <span className="billboard__pick-label">{it.title}</span>
              </button>
            );
          })}
        </section>
      )}
    </section>
  );
}
