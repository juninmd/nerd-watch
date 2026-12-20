/**
 * Anfitrião do "assistir junto": abre a sala com o vídeo que está tocando, mostra o convite e deixa o painel do chat
 * flutuando sobre o app enquanto a sala existir. O `<video>` é o do player global, então a sala segue o vídeo mesmo
 * quando a tela muda ou o player vai para a barra.
 */
import { Button, Dialog, Stack, Text, TextField } from '@juninmd/sonido';
import { useState, useSyncExternalStore } from 'react';
import { createParty } from '../api/party.ts';
import { canShareAppLink, copyText } from '../app/share-link.ts';
import { showToast } from '../app/state.ts';
import { getNowPlaying, getVideo } from '../player/player-dock.ts';
import { Icon } from '../ui/icon.tsx';
import { openOverlay } from '../ui/overlay.tsx';
import { PartyPanel } from './party-panel.tsx';
import { createPartySession, type PartySession, type PartyView } from './party-session.ts';
import { inviteLink, isLoopbackHost, shareableSrc } from './party-sync.ts';

interface HostParty {
  session: PartySession;
  view: PartyView;
  invite: string;
  title: string;
}

let party: HostParty | null = null;
const listeners = new Set<() => void>();
const emit = (): void => {
  for (const fn of listeners) fn();
};
const subscribe = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** Por que este vídeo não pode ser compartilhado agora, ou null se pode. */
export const partyBlockReason = (): string | null => {
  const now = getNowPlaying();
  if (!now) return 'Abra um vídeo para assistir junto.';
  if (now.item.embedUrl) return 'Vídeo que toca por embed (YouTube e afins) não dá para sincronizar.';
  if (now.item.hls) return 'Canal ao vivo já toca igual para todo mundo; não precisa de sessão.';
  if (!shareableSrc(now.item.src, location.origin)) return 'Este vídeo foi aberto só neste aparelho. Abra pelo servidor (pasta, torrent, Telegram) para chamar alguém.';
  if (!canShareAppLink()) return 'No app desktop não há endereço para o amigo abrir. Use o NerdWatch pelo navegador, no endereço que o amigo alcança.';
  return null;
};

const ended = (reason: string): void => {
  if (!party) return;
  party = { ...party, view: { ...party.view, status: 'ended', endedReason: reason } };
  emit();
};

const start = async (name: string): Promise<void> => {
  const now = getNowPlaying();
  const video = getVideo();
  const src = now ? shareableSrc(now.item.src, location.origin) : null;
  if (!now || !video || !src) throw new Error(partyBlockReason() ?? 'Abra um vídeo para assistir junto.');
  const startKey = now.item.key;
  const created = await createParty({
    media: { src, title: now.item.title },
    name,
    position: video.currentTime,
    playing: !video.paused,
  });
  const session = createPartySession({
    id: created.id,
    memberKey: created.memberKey,
    video: getVideo,
    // Trocar de vídeo encerra: o convite é daquele vídeo, e o amigo ficaria vendo outra coisa.
    shouldEnd: () => (getNowPlaying()?.item.key === startKey ? null : 'A sessão terminou porque você trocou de vídeo.'),
    onChange: (view) => {
      if (party?.session === session) {
        party = { ...party, view };
        emit();
      }
    },
  });
  party = { session, view: session.view(), invite: inviteLink(location.origin, created.id, created.secret), title: now.item.title };
  emit();
  // Fechar a aba avisa a sala na hora, sem esperar o tempo de sumiço.
  window.addEventListener('pagehide', () => party?.session === session && session.leave('Você fechou o app.', true), { once: true });
};

function StartDialog({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const blocked = partyBlockReason();
  const loopback = isLoopbackHost(location.hostname);
  const nowItem = getNowPlaying()?.item;
  const external = Boolean(nowItem && shareableSrc(nowItem.src, location.origin)?.startsWith('https://'));
  const go = () => {
    if (!name.trim() || busy || blocked) return;
    setBusy(true);
    start(name.trim())
      .then(() => onClose())
      .catch((err: unknown) => {
        setBusy(false);
        showToast(err instanceof Error ? err.message : 'Não foi possível abrir a sessão');
      });
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title="Assistir junto"
      description="Gera um link de convite. Quem abrir vê só este vídeo, no mesmo ponto que você, e conversa no chat. A sua biblioteca e o resto do app continuam fechados."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button loading={busy} disabled={!name.trim() || Boolean(blocked)} onClick={go}>
            Abrir sessão
          </Button>
        </>
      }
    >
      <Stack gap="md">
        {blocked ? (
          <Text role="alert">{blocked}</Text>
        ) : (
          <TextField
            label="Seu nome na sessão"
            placeholder="Como o amigo vai te ver"
            value={name}
            maxLength={30}
            onChange={(e) => setName(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') go();
            }}
          />
        )}
        {!blocked && external && (
          <Text tone="dim" size="sm">
            Este vídeo vem de outro site, e quem entrar recebe o endereço dele. Se o link é de um serviço com a sua conta
            (como um debrid), quem entrar consegue usar esse link enquanto ele valer.
          </Text>
        )}
        {!blocked && loopback && (
          <Text tone="warning" size="sm">
            Você abriu o app pelo próprio computador ({location.host}). O convite usa este endereço, que o amigo não
            alcança: abra o NerdWatch pelo endereço de rede ou pelo domínio que ele usa e crie a sessão por lá.
          </Text>
        )}
      </Stack>
    </Dialog>
  );
}

export const openPartyDialog = (): void => {
  if (party && party.view.status !== 'ended') {
    showToast('A sessão já está aberta: o convite está no painel.');
    return;
  }
  openOverlay((close) => <StartDialog onClose={close} />);
};

export const partyActive = (): boolean => party !== null && party.view.status !== 'ended';

/** Para o botão do player acompanhar a sala abrindo e fechando. */
export const usePartyActive = (): boolean => useSyncExternalStore(subscribe, partyActive);

/** Painel flutuante do anfitrião, montado uma vez pela casca. */
export function PartyDock() {
  const p = useSyncExternalStore(subscribe, () => party);
  const [collapsed, setCollapsed] = useState(false);
  if (!p) return null;
  const close = () => {
    if (p.view.status === 'ended') {
      party = null;
      emit();
      return;
    }
    p.session.leave('Você encerrou a sessão.');
    ended('Você encerrou a sessão.');
  };
  if (collapsed) {
    return (
      <div className="nw-party-dock nw-party-dock--collapsed">
        <Button variant="secondary" iconStart={<Icon name="users" size="sm" />} onClick={() => setCollapsed(false)}>
          Sessão · {p.view.members.length || 1}
        </Button>
      </div>
    );
  }
  return (
    <aside className="nw-party-dock" aria-label="Assistir junto">
      <PartyPanel
        view={p.view}
        session={p.session}
        leaveLabel={p.view.status === 'ended' ? 'Fechar' : 'Encerrar sessão para todos'}
        onLeave={close}
        top={
          p.view.status !== 'ended' && (
            <Stack gap="xs">
              <Text size="sm" tone="dim">
                Convite para {p.title}
              </Text>
              <Stack direction="row" gap="xs">
                <Button
                  size="sm"
                  iconStart={<Icon name="link" size="sm" />}
                  onClick={() => void copyText(p.invite).then((ok) => showToast(ok ? 'Convite copiado: mande para quem vai assistir' : p.invite))}
                >
                  Copiar convite
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setCollapsed(true)}>
                  Recolher
                </Button>
              </Stack>
            </Stack>
          )
        }
      />
    </aside>
  );
}
