import { Tabs } from '@juninmd/sonido';
import { type ReactNode, type Ref, useId, useRef, useState } from 'react';
import { usePageTitle } from '../app/use-page-title.ts';
import { BackLink } from '../ui/back.tsx';
import { Billboard, type BillboardProps } from '../ui/billboard.tsx';

export interface TitleTab {
  key: string;
  label: string;
  content: ReactNode;
  /** Monta já na abertura (busca de streams); as outras só montam quando a pessoa entra nelas. */
  eager?: boolean;
}

export interface TitleScreenProps extends BillboardProps {
  /** Destino de "Voltar" quando a aba começou aqui. */
  backTo?: string;
  /** Onde o vídeo aparece: entre o destaque e as abas, na largura toda. */
  stage?: ReactNode;
  tabs?: ReadonlyArray<TitleTab | false | null>;
  tab?: string | null;
  onTab?: (key: string) => void;
}

/** Aba aberta da ficha. `jump` é para os botões do destaque: troca e leva a pessoa até o painel. */
export const useTitleTab = () => {
  const [tab, setTab] = useState<string | null>(null);
  const jump = (key: string): void => {
    setTab(key);
    requestAnimationFrame(() => {
      const panel = document.querySelector<HTMLElement>('.title-panel:not([hidden])');
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      panel?.closest('.title-tabs')?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
      panel?.focus({ preventScroll: true });
    });
  };
  return { tab, onTab: setTab, jump };
};

/** Painéis visitados continuam montados: trocar de aba não derruba busca de streams nem vídeo em andamento. */
function TitleTabs({ tabs, tab, onTab }: { tabs: readonly TitleTab[]; tab: string; onTab: (key: string) => void }) {
  const id = useId();
  const visited = useRef(new Set<string>());
  visited.current.add(tab);
  // Uma seção só não é aba: sai sem lista nem papel de painel.
  if (tabs.length === 1) return <div className="title-panel">{tabs[0]?.content}</div>;
  return (
    <div className="title-tabs">
      <Tabs label="Seções do título" idPrefix={id} hasPanels items={tabs.map(({ key, label }) => ({ key, label }))} value={tab} onChange={onTab} />
      {tabs.map((t) => (
        <div
          key={t.key}
          id={`${id}-panel-${t.key}`}
          role="tabpanel"
          aria-labelledby={`${id}-${t.key}`}
          tabIndex={-1}
          className="title-panel"
          hidden={t.key !== tab}
        >
          {(t.eager || visited.current.has(t.key)) && t.content}
        </div>
      ))}
    </div>
  );
}

/** Toda ficha (título de qualquer fonte, item de addon, pessoa): voltar, destaque, palco do vídeo e abas. */
export function TitleScreen({ backTo = '/library', stage, tabs = [], tab, onTab, synopsis, ...billboard }: TitleScreenProps) {
  usePageTitle(billboard.title);
  const shown = tabs.filter((t): t is TitleTab => Boolean(t));
  const [own, setOwn] = useState<string | null>(null);
  const wanted = onTab ? tab : own;
  const active = shown.find((t) => t.key === wanted)?.key ?? shown[0]?.key;
  return (
    <>
      <div className="title-back">
        <BackLink href={`#${backTo}`} label="Voltar" useHistory />
      </div>
      <Billboard {...billboard} synopsis={synopsis === undefined ? undefined : synopsis || 'Sem sinopse disponível.'} />
      {stage}
      {active && <TitleTabs tabs={shown} tab={active} onTab={onTab ?? setOwn} />}
    </>
  );
}

/** Lugar do vídeo na ficha: fica vazio (e sem ocupar espaço) até alguém escolher uma fonte. */
export function PlayerSlot({ hostRef }: { hostRef: Ref<HTMLDivElement> }) {
  return <div className="title-stage" ref={hostRef} />;
}
