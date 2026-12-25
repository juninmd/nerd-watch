import { Artwork, Button } from '@juninmd/sonido';
import { useState } from 'react';
import { useTitleLogo } from '../catalog/use-title-logo.ts';
import { openPickDialog } from '../library/pick-dialog.tsx';
import { mediaUrl } from '../platform/tauri.ts';
import { EMBED_SANDBOX } from '../player/watch-embed.ts';
import { BillboardCopy, BillboardImage } from '../ui/billboard.tsx';
import { Icon } from '../ui/icon.tsx';
import type { FeaturedItem } from './home-billboard-model.ts';
import { setPreviewPref, useTrailerPreview } from './use-trailer-preview.ts';

/** Sorteio da própria lista: é a resposta para "não sei o que ver", então fica ao lado do botão de assistir. */
export function PickButton() {
  return (
    <Button variant="ghost" size="lg" iconStart={<Icon name="dice" size="sm" />} onClick={openPickDialog}>
      O que assistir hoje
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
  return (
    <section className="billboard" data-size="home" data-art={item.backdrop ? 'wide' : 'poster'} aria-label="Em destaque">
      <div className="billboard__art" aria-hidden="true">
        {items.map((it, i) => {
          const src = it.backdrop ?? it.poster;
          return src && <BillboardImage key={it.key} src={src} soft={!it.backdrop} active={i === active} />;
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
          kicker={item.kicker}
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
              <PickButton />
              <Button variant="ghost" size="lg" iconStart={<Icon name="clock" size="sm" />} href="#/sessao">
                Cabe no meu tempo
              </Button>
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
                {src && <img src={mediaUrl(src)} alt="" loading="lazy" decoding="async" />}
                <span className="billboard__pick-label">{it.title}</span>
              </button>
            );
          })}
        </section>
      )}
    </section>
  );
}
