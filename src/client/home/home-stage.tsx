import { Button, ProgressBar, Switch } from '@juninmd/sonido';
import { type ReactNode, useId, useRef, useState } from 'react';
import { EMBED_SANDBOX } from '../player/watch-embed.ts';
import { mediaUrl } from '../platform/tauri.ts';
import { Icon } from '../ui/icon.tsx';
import { nextSlide } from './home-hero.ts';
import { setPreviewPref, useTrailerPreview } from './use-trailer-preview.ts';
import { type StageItem, type StageResume, shelfCounter } from './home-stage-model.ts';

const calm = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Palco da home ("Projetor com vidro"): a arte do título escolhido ocupa a tela, o letreiro diz o nome, o vidro
 * guarda "Continuar de onde parou" e a prateleira "Em cartaz" troca o que está projetado. A troca é sempre
 * manual. O cabeçalho da tela (h1) é o primeiro filho fixo: o foco vai para ele ao abrir e ele não pode remontar.
 */
export function HomeStage({ header, items, resume }: { header: ReactNode; items: readonly StageItem[]; resume: StageResume | null }) {
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const shelfId = useId();
  const resumeId = useId();
  const count = items.length;
  const active = count ? Math.min(index, count - 1) : 0;
  const item = items[active];
  const preview = useTrailerPreview(item?.trailer ?? null);

  const pick = (i: number) => {
    setIndex(i);
    const rail = track.current;
    const card = rail?.children[i] as HTMLElement | undefined;
    if (!rail || !card) return;
    rail.scrollTo({ left: card.offsetLeft - (rail.clientWidth - card.offsetWidth) / 2, behavior: calm() ? 'auto' : 'smooth' });
  };
  const fan = [items[(active + 2) % Math.max(count, 1)]?.poster, items[(active + 1) % Math.max(count, 1)]?.poster, resume?.poster ?? item?.poster]
    .filter((src): src is string => Boolean(src));

  return (
    <section className="nw-stage" data-empty={item ? undefined : ''}>
      {header}
      {item && (
        <>
          <div className="nw-stage__screen" aria-hidden="true">
            {items.map((it, i) =>
              it.backdrop ? (
                <img
                  key={it.key}
                  src={mediaUrl(it.backdrop)}
                  alt=""
                  decoding="async"
                  data-active={i === active || undefined}
                  data-poster={it.backdrop === it.poster || undefined}
                />
              ) : null,
            )}
            {preview.src && (
              <iframe
                key={preview.src}
                className="nw-stage__preview"
                src={preview.src}
                title="Prévia muda do trailer"
                tabIndex={-1}
                sandbox={EMBED_SANDBOX}
                allow="autoplay; encrypted-media"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            )}
            {item.year && (
              <span key={item.key} className="nw-stage__year">
                {item.year}
              </span>
            )}
          </div>
          <span className="sr-only" aria-live="polite" aria-atomic="true">
            {active + 1} de {count}: {item.title}
          </span>
          <div key={item.key} className="nw-stage__copy">
            <p className="nw-stage__kicker">
              {item.year && <span>{item.year}</span>}
              {item.year && <span className="nw-stage__rule" aria-hidden="true" />}
              <span>{item.kicker}</span>
            </p>
            <h2 className="nw-stage__title" data-long={item.title.length > 22 || undefined}>
              {item.title}
            </h2>
            {item.logline && <p className="nw-stage__logline">{item.logline}</p>}
            <div className="nw-stage__actions">
              <Button variant="primary" size="lg" href={`#${item.play.path}`} iconStart={<Icon name="play" />}>
                {item.play.label}
              </Button>
              {item.details && (
                <Button variant="secondary" size="lg" href={`#${item.details}`}>
                  Detalhes e fontes
                </Button>
              )}
              {item.trailer && <Switch label="Prévia do trailer" checked={preview.enabled} onChange={setPreviewPref} />}
            </div>
          </div>
          {resume && (
            <aside className="nw-stage__resume nw-glass" aria-labelledby={resumeId}>
              <div className="nw-stage__fan" aria-hidden="true">
                {fan.map((src, i) => (
                  <img key={`${i}:${src}`} src={mediaUrl(src)} alt="" loading="lazy" data-layer={fan.length - 1 - i} />
                ))}
              </div>
              <div className="nw-stage__resume-body">
                <h2 id={resumeId} className="nw-stage__resume-label">
                  Continuar de onde parou
                </h2>
                <p className="nw-stage__resume-title">{resume.title}</p>
                {resume.subtitle && <p className="nw-stage__resume-meta">{resume.subtitle}</p>}
                {resume.fraction !== null && (
                  <ProgressBar size="sm" value={resume.fraction} label={`${Math.round(resume.fraction * 100)}% assistido`} showValue />
                )}
                <Button variant="secondary" size="sm" href={`#${resume.path}`} iconStart={<Icon name="play" size="sm" />}>
                  Continuar
                </Button>
              </div>
            </aside>
          )}
          <section className="nw-stage__shelf nw-glass" aria-labelledby={shelfId}>
            <div className="nw-stage__shelf-head">
              <h2 id={shelfId} className="nw-stage__shelf-title">
                Em cartaz <span aria-hidden="true">{shelfCounter(active, count)}</span>
              </h2>
              {count > 1 && (
                <div className="nw-stage__arrows">
                  <Button variant="secondary" size="icon" aria-label="Título anterior" onClick={() => pick(nextSlide(active, count, -1))}>
                    <Icon name="back" />
                  </Button>
                  <Button variant="secondary" size="icon" aria-label="Próximo título" onClick={() => pick(nextSlide(active, count, 1))}>
                    <Icon name="forward" />
                  </Button>
                </div>
              )}
            </div>
            <div className="nw-stage__track" ref={track}>
              {items.map((it, i) => (
                <button
                  key={it.key}
                  type="button"
                  className="nw-stage__pick"
                  aria-pressed={i === active}
                  aria-label={[it.title, it.year].filter(Boolean).join(', ')}
                  onClick={() => pick(i)}
                >
                  {it.poster && <img src={mediaUrl(it.poster)} alt="" loading="lazy" decoding="async" />}
                  <span aria-hidden="true">{it.title}</span>
                </button>
              ))}
            </div>
          </section>
        </>
      )}
    </section>
  );
}
