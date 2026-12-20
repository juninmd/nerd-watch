/**
 * Painel do "assistir junto": quem está na sala, o chat e o botão de sair. O mesmo para anfitrião (flutuando sobre o
 * app) e convidado (ao lado do vídeo).
 */
import { Avatar, Badge, Button, Stack, Text, TextField } from '@juninmd/sonido';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '../ui/icon.tsx';
import type { PartySession, PartyView } from './party-session.ts';

const STATUS_TEXT: Record<PartyView['status'], string> = {
  connecting: 'Entrando…',
  live: 'Ao vivo',
  reconnecting: 'Sem conexão, tentando de novo…',
  ended: 'Sessão encerrada',
};

const time = (at: number): string => new Date(at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

export function PartyPanel({
  view,
  session,
  leaveLabel,
  onLeave,
  top,
}: {
  view: PartyView;
  session: PartySession;
  leaveLabel: string;
  onLeave: () => void;
  top?: React.ReactNode;
}) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  const count = view.messages.length;

  // Mensagem nova rola só a lista até o fim (scrollIntoView rolaria a página inteira e tiraria o vídeo da tela no celular).
  useEffect(() => {
    const el = list.current;
    if (count > 0 && el) el.scrollTop = el.scrollHeight;
  }, [count]);

  const send = async () => {
    const text = draft.trim();
    if (!text || sending || view.status === 'ended') return;
    setSending(true);
    const failed = await session.say(text);
    setSending(false);
    setError(failed);
    if (!failed) setDraft('');
  };

  const live = view.status === 'live';
  return (
    <Stack gap="sm" className="nw-party-panel">
      <Stack direction="row" justify="between" align="center" gap="sm">
        <Stack direction="row" gap="xs" align="center">
          <Icon name="users" size="sm" />
          <Text as="span" weight="strong">
            Assistindo junto
          </Text>
        </Stack>
        <Badge tone={live ? 'success' : view.status === 'ended' ? 'neutral' : 'warning'}>{STATUS_TEXT[view.status]}</Badge>
      </Stack>
      {top}
      {view.status === 'ended' && view.endedReason && (
        <Text tone="dim" role="status">
          {view.endedReason}
        </Text>
      )}
      {view.needsTap && (
        <Button iconStart={<Icon name="play" size="sm" />} onClick={() => session.tapToPlay()}>
          Tocar junto
        </Button>
      )}
      {view.members.length > 0 && (
        <ul className="nw-party-members" aria-label="Quem está na sessão">
          {view.members.map((m) => (
            <li key={`${m.name}-${m.host}-${m.you}`}>
              <span aria-hidden>
                <Avatar name={m.name} size={24} />
              </span>
              <Text as="span" size="sm">
                {m.name}
                {m.you ? ' (você)' : ''}
                {m.host ? ' · anfitrião' : ''}
              </Text>
            </li>
          ))}
        </ul>
      )}
      <ol ref={list} className="nw-party-chat" aria-label="Conversa" aria-live="polite">
        {view.messages.map((m) =>
          m.system ? (
            <li key={m.id} className="nw-party-chat__system">
              <Text as="span" size="sm" tone="dim">
                {m.text} · {time(m.at)}
              </Text>
            </li>
          ) : (
            <li key={m.id}>
              <Text as="span" size="sm" weight="strong">
                {m.from}
              </Text>{' '}
              <Text as="span" size="sm" tone="dim">
                {time(m.at)}
              </Text>
              <Text as="p" size="sm" className="nw-party-chat__text">
                {m.text}
              </Text>
            </li>
          ),
        )}
      </ol>
      {view.status !== 'ended' && (
        <div className="nw-party-compose">
          <TextField
            label="Mensagem"
            hideLabel
            placeholder="Escreva para a sala"
            value={draft}
            maxLength={500}
            error={error ?? undefined}
            onChange={(e) => setDraft(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <Button aria-label="Enviar mensagem" size="icon" disabled={!draft.trim() || sending} onClick={() => void send()}>
            <Icon name="send" size="sm" />
          </Button>
        </div>
      )}
      <Button variant="ghost" size="sm" onClick={onLeave}>
        {leaveLabel}
      </Button>
    </Stack>
  );
}
