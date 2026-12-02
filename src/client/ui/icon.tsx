import { type IconName, iconPaths } from './icons.ts';

/** Ícone de traço (24x24, `currentColor`) do app, para usar direto ou como `icon` dos componentes do Sonido. */
export function Icon({ name, size }: { name: IconName; size?: 'sm' }) {
  const px = size === 'sm' ? 16 : 20;
  return (
    <svg
      width={px}
      height={px}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flex: "none" }}
      viewBox="0 0 24 24"
      aria-hidden="true"
      // Seguro: traços SVG constantes de icons.ts, nunca dado externo.
      dangerouslySetInnerHTML={{ __html: iconPaths(name) }}
    />
  );
}
