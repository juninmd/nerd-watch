/**
 * Tela de quem chega pelo convite do "assistir junto". Não monta o app: o convidado não tem acesso à biblioteca nem às
 * outras telas, só ao vídeo da sala, ao estado de reprodução e ao chat.
 */
import { Button, Card, Stack, Text, TextField } from '@juninmd/sonido';
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { joinParty, PartyApiError } from '../api/party.ts';
import { Icon } from '../ui/icon.tsx';
import { PartyPanel } from './party-panel.tsx';
import { createPartySession, type PartySession, type PartyView } from './party-session.ts';

const KEY_STORE = 'nw.party.member';

interface Joined {
  id: string;
  memberKey: string;
  media: { src: string; title: string };
}

/** A chave fica na aba (sessionStorage): recarregar a página não cria outra pessoa na sala. */
const savedJoin = (id: string): Joined | null => {
  try {
    const raw = JSON.parse(sessionStorage.getItem(KEY_STORE) ?? 'null') as Joined | null;
    return raw && raw.id === id && typeof raw.memberKey === 'string' && typeof raw.media?.src === 'string' ? raw : null;
  } catch {
    return null;
  }
};

const saveJoin = (j: Joined | null): void => {
  try {
    if (j) sessionStorage.setItem(KEY_STORE, JSON.stringify(j));
    else sessionStorage.removeItem(KEY_STORE);
  } catch {
    // sem sessionStorage: recarregar pede o nome de novo
  }
};

function Room({ joined, onEnded }: { joined: Joined; onEnded: (canRejoin: boolean) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [session, setSession] = useState<PartySession | null>(null);
  const [view, setView] = useState<PartyView | null>(null);

  useEffect(() => {
    const s = createPartySession({ id: joined.id, memberKey: joined.memberKey, video: () => video.current, onChange: setView });
    setSession(s);
    setView(s.view());
    // Fechar a aba não avisa a sala: o navegador dispara o mesmo evento ao recarregar, e recarregar tem que manter a
    // pessoa na sala (a chave fica na aba). Quem fecha some da lista depois do tempo de sumiço.
    return () => s.leave('Você saiu.');
  }, [joined]);

  useEffect(() => {
    if (view?.status === 'ended') saveJoin(null);
  }, [view?.status]);

  return (
    <div className="nw-party-guest">
      <div className="nw-party-guest__stage">
        <Text as="h1" size="lg" weight="strong">
          {joined.media.title}
        </Text>
        {/* biome-ignore lint/a11y/useMediaCaption: a legenda do vídeo é do anfitrião; a sala não leva trilhas */}
        <video ref={video} src={joined.media.src} aria-label={`Vídeo: ${joined.media.title}`} controls playsInline preload="auto" className="nw-party-guest__video" />
      </div>
      <Card padding="md" className="nw-party-guest__side">
        {session && view && <PartyPanel view={view} session={session} leaveLabel={view.status === 'ended' ? 'Voltar' : 'Sair da sessão'} onLeave={() => {
          if (view.status !== 'ended') session.leave('Você saiu da sessão.');
          else onEnded(view.canRejoin);
        }} />}
      </Card>
    </div>
  );
}

function Guest({ id, secret }: { id: string; secret: string }) {
  const [joined, setJoined] = useState<Joined | null>(() => savedJoin(id));
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [gone, setGone] = useState(false);

  if (joined)
    return (
      <Room
        joined={joined}
        onEnded={(canRejoin) => {
          setBusy(false);
          setGone(!canRejoin);
          setJoined(null);
        }}
      />
    );

  if (gone)
    return (
      <main className="nw-party-join">
        <Card padding="lg">
          <Stack gap="md">
            <Text as="h1" size="lg" weight="strong">
              Esta sessão terminou
            </Text>
            <Text tone="dim">Para assistir de novo, peça um convite novo para quem te chamou.</Text>
          </Stack>
        </Card>
      </main>
    );

  const join = () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError(null);
    joinParty(id, secret, name.trim())
      .then((r) => {
        const j = { id, memberKey: r.memberKey, media: r.media };
        saveJoin(j);
        setJoined(j);
      })
      .catch((err: unknown) => {
        setBusy(false);
        if (err instanceof PartyApiError && err.status === 410) {
          setGone(true);
          return;
        }
        setError(err instanceof Error ? err.message : 'Não foi possível entrar');
      });
  };

  return (
    <main className="nw-party-join">
      <Card padding="lg">
        <Stack gap="md">
          <Stack direction="row" gap="sm" align="center">
            <Icon name="users" />
            <Text as="h1" size="lg" weight="strong">
              Você foi chamado para assistir junto
            </Text>
          </Stack>
          <Text tone="dim">
            O vídeo toca no mesmo ponto para todo mundo, e dá para conversar enquanto assiste. Você vê só esta sessão.
          </Text>
          <TextField
            label="Seu nome"
            placeholder="Como os outros vão te ver"
            value={name}
            maxLength={30}
            error={error ?? undefined}
            onChange={(e) => setName(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') join();
            }}
          />
          <Button loading={busy} disabled={!name.trim()} iconStart={<Icon name="play" size="sm" />} onClick={join}>
            Entrar
          </Button>
        </Stack>
      </Card>
    </main>
  );
}

export const mountPartyGuest = (host: HTMLElement, invite: { id: string; secret: string }): void => {
  document.title = 'Assistir junto · nerd-watch';
  createRoot(host).render(<Guest id={invite.id} secret={invite.secret} />);
};
