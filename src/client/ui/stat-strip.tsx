export interface Stat {
  label: string;
  value: string;
  hint?: string;
}

/** Números lado a lado, sem caixa: rótulo pequeno embaixo do valor. */
export function StatStrip({ items }: { items: readonly Stat[] }) {
  return (
    <dl className="stat-strip">
      {items.map((s) => (
        <div key={s.label}>
          <dt>{s.label}</dt>
          <dd>{s.value}</dd>
          {s.hint && <dd className="stat-strip__hint">{s.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}
