import { Badge, Card, CardDescription, CardHeader, CardTitle, Stack } from '@juninmd/sonido';
import type { ReactNode } from 'react';
import { Icon } from '../ui/icon.tsx';
import type { IconName } from '../ui/icons.ts';

export interface ConnStatus {
  ok: boolean;
  label: string;
}

interface ConnCardProps {
  icon: IconName;
  title: string;
  description: ReactNode;
  /** Selo de estado à direita (conectado, não configurado…); `undefined` = sem selo. */
  status?: ConnStatus;
  id?: string;
  tabIndex?: number;
  children?: ReactNode;
}

/** Cartão das centrais de Conexões, Importar e Credenciais: ícone, título, descrição, estado e o conteúdo. */
export function ConnCard({ icon, title, description, status, id, tabIndex, children }: ConnCardProps) {
  return (
    <Card id={id} tabIndex={tabIndex} padding="lg">
      <CardHeader>
        <Stack direction="row" align="center" gap="sm" wrap>
          <Icon name={icon} />
          <CardTitle>{title}</CardTitle>
        </Stack>
        {status && (
          <Badge tone={status.ok ? 'success' : 'neutral'} dot>
            {status.label}
          </Badge>
        )}
      </CardHeader>
      {description && <CardDescription>{description}</CardDescription>}
      {children}
    </Card>
  );
}
