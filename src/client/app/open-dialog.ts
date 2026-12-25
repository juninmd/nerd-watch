import type { ReactNode } from 'react';
import { openOverlay } from '../ui/overlay.tsx';

/** Abre um diálogo na camada de overlays; `openOverlay` já devolve o foco a quem abriu ao fechar. */
export const openDialog = (render: (close: () => void) => ReactNode): (() => void) => openOverlay(render);
