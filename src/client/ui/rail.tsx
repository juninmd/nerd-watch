import { Button } from '@juninmd/sonido';
import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Icon } from './icon.tsx';

export interface RailProps {
  title: string;
  /** `wide` = arte 16:9 (continuar assistindo, addons); `poster` = capa 2:3; `ranked` = capa com o número da posição ao lado. */
  shape?: 'poster' | 'wide' | 'ranked';
  /** Ao lado do título, em tom apagado: de onde vem a lista. */
  hint?: string;
  /** À direita do título: "Ver tudo", "Limpar"… */
  action?: ReactNode;
  children: ReactNode;
}

const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Trilho horizontal com encaixe: o dedo e o teclado rolam; no mouse, setas que somem quando não há o que rolar. */
export function Rail({ title, shape = 'poster', hint, action, children }: RailProps) {
  const id = useId();
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => {
      const max = el.scrollWidth - el.clientWidth;
      const next = { start: el.scrollLeft <= 2, end: el.scrollLeft >= max - 2 };
      setEdges((prev) => (prev.start === next.start && prev.end === next.end ? prev : next));
    };
    // Cartão que entra ou sai muda a largura do conteúdo sem mudar a do trilho: por isso os dois observadores.
    const size = new ResizeObserver(measure);
    const items = new MutationObserver(measure);
    size.observe(el);
    items.observe(el, { childList: true });
    el.addEventListener('scroll', measure, { passive: true });
    measure();
    return () => {
      size.disconnect();
      items.disconnect();
      el.removeEventListener('scroll', measure);
    };
  }, []);

  // Os cartões entram em cascata quando o trilho aparece na tela, não quando monta lá embaixo (styles/micro-motion.css).
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const entry = new IntersectionObserver(
      (seenNow) => {
        if (!seenNow.some((e) => e.isIntersecting)) return;
        setSeen(true);
        entry.disconnect();
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    entry.observe(el);
    return () => entry.disconnect();
  }, []);

  const move = (side: -1 | 1) => {
    const el = track.current;
    el?.scrollBy({ left: side * el.clientWidth * 0.85, behavior: calm() ? 'auto' : 'smooth' });
  };
  return (
    <section className="rail" data-shape={shape} data-seen={seen || undefined} aria-labelledby={id}>
      <div className="rail__head">
        <h2 id={id} className="block-title">
          {title}
        </h2>
        {hint && <p className="rail__hint">{hint}</p>}
        {action && <div className="rail__action">{action}</div>}
        {!(edges.start && edges.end) && (
          <div className="rail__nav">
            <Button variant="ghost" size="icon" aria-label={`${title}: anteriores`} disabled={edges.start} onClick={() => move(-1)}>
              <Icon name="back" size="sm" />
            </Button>
            <Button variant="ghost" size="icon" aria-label={`${title}: próximos`} disabled={edges.end} onClick={() => move(1)}>
              <Icon name="forward" size="sm" />
            </Button>
          </div>
        )}
      </div>
      <div className="rail__track" ref={track}>
        {children}
      </div>
    </section>
  );
}
