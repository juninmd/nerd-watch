import { Button, Stack, Text } from '@juninmd/sonido';
import { useState } from 'react';
import { searchTelegramHistory, type TelegramChannelDetailDto } from '../api/index.ts';
import { showToast } from '../app/state.ts';
import type { LoadAllControls } from './use-load-all.ts';
import { isLoadingAll, waitLabel } from './video-count.ts';

/** Botão que roda uma ação demorada (fala com o Telegram) com feedback e sem clique duplo. */
function RemoteAction({ label, run, onDone }: { label: string; run: () => Promise<{ message: string; added: number }>; onDone: (added: number) => void }) {
  const [busy, setBusy] = useState(false);
  const click = () => {
    setBusy(true);
    run()
      .then(({ message, added }) => {
        showToast(message);
        setBusy(false);
        onDone(added);
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Não foi possível falar com o Telegram agora');
        setBusy(false);
      });
  };
  return (
    <Button variant="ghost" onClick={click} disabled={busy}>
      {busy ? 'Carregando do Telegram…' : label}
    </Button>
  );
}

interface VideosFooterProps {
  d: TelegramChannelDetailDto;
  matches: number;
  visible: number;
  query: string;
  loader: LoadAllControls;
  onShowMore: () => void;
  /** Vídeos novos vieram do Telegram: amplia a janela visível em `added` e recarrega o canal. */
  onLoaded: (added: number) => void;
}

/** Parou no meio (pausa, erro, espera longa do Telegram): diz por quê, ao lado do botão de continuar. */
const stopReason = (status: LoadAllControls['status']): string | null => {
  if (status.kind === 'rate-limited') return `O Telegram pediu para esperar ${waitLabel(status.seconds)} antes de ler mais.`;
  if (status.kind === 'error') return status.message;
  return null;
};

/**
 * Rodapé da lista: mostrar mais (local), a leitura do canal inteiro (pausar/continuar), buscar no Telegram (só com o
 * canal pela metade: completo, a busca local já vê tudo) ou fim do histórico.
 */
export function VideosFooter({ d, matches, visible, query, loader, onShowMore, onLoaded }: VideosFooterProps) {
  const more =
    matches > visible ? (
      <Button variant="ghost" onClick={onShowMore}>
        Mostrar mais ({matches - visible})
      </Button>
    ) : null;
  if (d.mode !== 'personal' && d.mode !== 'public') return more;
  if (isLoadingAll(loader.status)) {
    return (
      <Stack direction="row" align="center" gap="sm" wrap>
        {more}
        <Button variant="ghost" size="sm" onClick={loader.pause}>
          Pausar carregamento
        </Button>
      </Stack>
    );
  }
  if (more) return more;
  const q = query.trim();
  if (q && d.canLoadMore) {
    return (
      <RemoteAction
        key={`search-${q}`}
        label={`Buscar “${q}” no Telegram`}
        onDone={onLoaded}
        run={async () => {
          const res = await searchTelegramHistory(d.titleId, q);
          const message = res.found === 0 ? 'o Telegram não achou nenhum vídeo com esse texto' : `${res.found} vídeo(s) achado(s), ${res.added} novo(s) na lista`;
          return { message, added: res.added };
        }}
      />
    );
  }
  if (d.canLoadMore) {
    const reason = stopReason(loader.status);
    return (
      <Stack gap="xs">
        {reason && (
          <Text as="p" tone="dim">
            {reason}
          </Text>
        )}
        <div>
          <Button variant="ghost" onClick={loader.start}>
            Continuar carregando o canal inteiro
          </Button>
        </div>
      </Stack>
    );
  }
  return d.items.length > 0 ? <Text as="p" tone="dim">Fim do histórico: todos os vídeos desse canal já estão aqui.</Text> : null;
}
