import { Button, EmptyState } from '@juninmd/sonido';
import type { ReactNode } from 'react';
import { Icon } from './icon.tsx';

export interface RetryStateProps {
  title: string;
  description?: ReactNode;
  titleAs?: 'h1' | 'h2';
  onRetry: () => void;
}

/** Erro recuperável de tela: mesma ação e texto do LoadError da casca, agora com um retry que a tela controla. */
export function RetryState({ title, description, titleAs, onRetry }: RetryStateProps) {
  return (
    <EmptyState
      icon={<Icon name="alert" />}
      title={title}
      titleAs={titleAs}
      description={description}
      action={
        <Button variant="ghost" size="sm" onClick={onRetry}>
          Tentar de novo
        </Button>
      }
    />
  );
}
