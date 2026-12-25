import { Button, EmptyState, Skeleton } from '@juninmd/sonido';
import { BackButton } from '../ui/back.tsx';
import { Icon } from '../ui/icon.tsx';

/**
 * Erro ao carregar um título ou pessoa: a tela não fica sem saída. "Voltar" usa o histórico
 * (ou vai para o Início se a aba começou aqui) e "tentar de novo" refaz a requisição.
 * A mensagem é fixa: o texto do servidor (ex.: "parâmetros inválidos") não é para o usuário.
 */
export function TitleError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert">
      <EmptyState
        titleAs="h1"
        icon={<Icon name="alert" />}
        title="Não foi possível carregar este título"
        action={
          <>
            <BackButton label="Voltar" />
            <Button size="sm" onClick={onRetry}>
              Tentar de novo
            </Button>
          </>
        }
      />
    </div>
  );
}

/** Esqueleto da ficha enquanto a primeira resposta não chega. */
export function TitleSkeleton() {
  return <Skeleton media rows={5} label="Carregando título…" />;
}
