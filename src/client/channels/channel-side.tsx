import { Badge, Tabs } from '@juninmd/sonido';
import { ALL, type TopicTab } from './channel-topics.ts';

/** Abas por subgrupo (tópico do fórum): "Todos" mostra tudo agrupado; cada aba mostra só aquele tópico. */
export function TopicTabs({ tabs, active, total, onChange }: { tabs: readonly TopicTab[]; active: string; total: number; onChange: (id: string) => void }) {
  if (tabs.length === 0) return null;
  const items = [{ key: ALL, label: 'Todos', badge: <Badge>{total}</Badge> }, ...tabs.map((t) => ({ key: t.id, label: `${t.pinned ? '📌 ' : ''}${t.title}`, badge: <Badge>{t.count}</Badge> }))];
  return <Tabs className="tg-topics" items={items} value={active} onChange={onChange} label="Subgrupos do canal" variant="pill" />;
}
