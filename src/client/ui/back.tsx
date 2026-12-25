/** Navegação de volta das telas de detalhe, com os componentes do Sonido. */
import { Button } from '@juninmd/sonido';
import type { MouseEvent } from 'react';
import { navigate } from '../app/router.ts';
import { hasAppBack } from '../app/scroll-memory.ts';
import { Icon } from './icon.tsx';

/** Volta no histórico; se a aba começou nesta tela, vai para `fallback` em vez de sair do app. */
export function BackButton({ label = 'voltar', fallback = '/' }: { label?: string; fallback?: string }) {
  const back = () => {
    if (hasAppBack(history.state)) history.back();
    else navigate(fallback);
  };
  return (
    <Button variant="ghost" size="sm" data-tv-skip="" iconStart={<Icon name="back" size="sm" />} onClick={back}>
      {label}
    </Button>
  );
}

/** Link de retorno no topo. `href` é o destino de reserva; com `useHistory` volta à tela de origem quando houver. */
export function BackLink({ href, label, useHistory = false }: { href: string; label: string; useHistory?: boolean }) {
  const onClick = (e: MouseEvent) => {
    if (!useHistory || !hasAppBack(history.state) || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    history.back();
  };
  return (
    <Button variant="ghost" size="sm" data-tv-skip="" href={href} onClick={onClick} iconStart={<Icon name="back" size="sm" />}>
      {label}
    </Button>
  );
}
