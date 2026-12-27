import { Button, Stack, Text, TextField } from '@juninmd/sonido';
import { type FormEvent, useState } from 'react';
import { type IptvProbeDto, probeIptv } from '../api/iptv.ts';
import { addSourceChannel } from '../api/sources.ts';
import { navigate } from '../app/router.ts';
import { showToast } from '../app/state.ts';
import { ConnCard } from './conn-card.tsx';
import { addInputs, connectionsLabel, defaultSelection, overLimit, type Selection, selectedCount, toggleCategory, validityLabel } from './iptv-model.ts';
import { IptvPicker } from './iptv-picker.tsx';

const errorText = (err: unknown, fallback: string): string => (err instanceof Error ? err.message : fallback);

/** Cartão IPTV das Conexões: servidor, usuário e senha → testar → escolher categorias → adicionar. Também aceita o link de uma lista M3U. */
export function IptvCard() {
  const [server, setServer] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [probe, setProbe] = useState<IptvProbeDto | null>(null);
  const [picked, setPicked] = useState<Selection>({ live: new Set(), vod: new Set() });
  const [busy, setBusy] = useState<'probe' | 'add' | 'm3u' | null>(null);
  const [m3u, setM3u] = useState('');
  const login = { server: server.trim(), username: username.trim(), password };

  const edit = (set: (v: string) => void) => (e: FormEvent<HTMLInputElement>) => {
    set(e.currentTarget.value);
    setProbe(null);
  };

  const test = async (e: FormEvent) => {
    e.preventDefault();
    if (!login.server) return showToast('Informe o endereço do servidor');
    setBusy('probe');
    try {
      const result = await probeIptv(login);
      setProbe(result);
      setPicked(defaultSelection(result));
    } catch (err) {
      setProbe(null);
      showToast(errorText(err, 'Não foi possível conectar ao servidor'));
    } finally {
      setBusy(null);
    }
  };

  const add = async () => {
    if (!probe) return;
    const inputs = addInputs(login, probe, picked);
    setBusy('add');
    try {
      const channels = [];
      for (const input of inputs) channels.push(await addSourceChannel('iptv', input));
      showToast(`${channels.map((c) => `${c.title}: ${c.itemCount}`).join(' · ')} adicionado`);
      setPassword('');
      setProbe(null);
      navigate('/telegram');
    } catch (err) {
      showToast(errorText(err, 'Não foi possível adicionar'));
    } finally {
      setBusy(null);
    }
  };

  const addM3u = async (e: FormEvent) => {
    e.preventDefault();
    if (!m3u.trim()) return;
    setBusy('m3u');
    try {
      const channel = await addSourceChannel('iptv', m3u.trim());
      setM3u('');
      showToast(`${channel.title} adicionado: ${channel.itemCount} canais`);
      navigate('/telegram');
    } catch (err) {
      showToast(errorText(err, 'Não foi possível adicionar a lista'));
    } finally {
      setBusy(null);
    }
  };

  const total = probe ? selectedCount(probe.live.categories, picked.live) + selectedCount(probe.vod.categories, picked.vod) : 0;
  const blocked = !probe || total === 0 || overLimit(probe, picked).length > 0;
  const extras = probe ? [validityLabel(probe.status.expiresAt), connectionsLabel(probe.status.maxConnections, probe.status.activeConnections)].filter(Boolean) : [];
  const setAll = (kind: 'live' | 'vod', on: boolean) => setPicked((p) => ({ ...p, [kind]: new Set(on && probe ? probe[kind].categories.map((c) => c.id) : []) }));

  return (
    <ConnCard
      icon="play"
      title="IPTV"
      description="Entre com os dados que o seu provedor enviou (servidor, usuário e senha) e escolha o que quer ver. Eles ficam só no seu computador. O app não traz nenhum servidor nem lista."
      status={probe ? { ok: true, label: 'Conectado' } : { ok: false, label: 'Não configurado' }}
    >
      <Stack as="form" gap="md" onSubmit={test}>
        <TextField label="Servidor" placeholder="http://servidor.exemplo:8080" hint="Pode colar o link completo que o provedor enviou, inclusive o de get.php." autoComplete="off" spellCheck={false} value={server} onChange={edit(setServer)} />
        <TextField label="Usuário" autoComplete="off" spellCheck={false} value={username} onChange={edit(setUsername)} />
        <TextField label="Senha" type="password" autoComplete="off" spellCheck={false} value={password} onChange={edit(setPassword)} />
        <Button variant="primary" type="submit" loading={busy === 'probe'}>
          Testar conexão
        </Button>
      </Stack>
      {probe && (
        <Stack gap="md">
          <Text as="p" role="status">
            Servidor ativo{extras.length > 0 ? `: ${extras.join(' · ')}` : ''}.
          </Text>
          <IptvPicker
            title="TV ao vivo"
            noun={['canal', 'canais']}
            categories={probe.live.categories}
            picked={picked.live}
            onToggle={(id) => setPicked((p) => ({ ...p, live: toggleCategory(p.live, id) }))}
            onAll={(on) => setAll('live', on)}
          />
          <IptvPicker
            title="Filmes"
            noun={['filme', 'filmes']}
            categories={probe.vod.categories}
            picked={picked.vod}
            note={probe.vod.unplayable > 0 ? `${probe.vod.unplayable.toLocaleString('pt-BR')} filmes em MKV/AVI ficaram de fora: o navegador não toca esses formatos.` : undefined}
            onToggle={(id) => setPicked((p) => ({ ...p, vod: toggleCategory(p.vod, id) }))}
            onAll={(on) => setAll('vod', on)}
          />
          {probe.live.categories.length + probe.vod.categories.length === 0 && (
            <Text as="p" tone="dim">
              O servidor aceitou o login, mas não tem canais nem filmes liberados para essa conta.
            </Text>
          )}
          <Button variant="primary" disabled={blocked} loading={busy === 'add'} onClick={add}>
            Adicionar {total.toLocaleString('pt-BR')} itens ao app
          </Button>
        </Stack>
      )}
      <Stack as="form" gap="sm" onSubmit={addM3u}>
        <TextField label="Ou cole o link de uma lista M3U" placeholder="https://exemplo.com/lista.m3u" autoComplete="off" spellCheck={false} value={m3u} onChange={(e) => setM3u(e.currentTarget.value)} />
        <Button variant="secondary" type="submit" loading={busy === 'm3u'} disabled={!m3u.trim()}>
          Adicionar lista
        </Button>
      </Stack>
    </ConnCard>
  );
}
