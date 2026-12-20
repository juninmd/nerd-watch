/**
 * Perfis na tela: "Quem está assistindo?", o botão do perfil na barra superior e o diálogo para criar, renomear e
 * apagar. Cada pessoa tem a própria lista, histórico, "continuar assistindo" e recomendações; o resto é da casa.
 */
import { Avatar, Button, ConfirmButton, Dialog, DropdownMenu, Stack, Text, TextField } from '@juninmd/sonido';
import { useCallback, useEffect, useState } from 'react';
import { createProfile, deleteProfile, listProfiles, renameProfile } from '../api/profiles.ts';
import { Icon } from '../ui/icon.tsx';
import { openOverlay } from '../ui/overlay.tsx';
import { showToast } from './state.ts';
import { DEFAULT_PROFILE, type Profile } from './profile.ts';

/** Igual ao teto do servidor (`MAX_PROFILES`): o botão de criar some antes de o servidor recusar. */
export const MAX_PROFILES = 5;

export interface ProfileActions {
  /** Troca de pessoa: grava a escolha e recarrega o app inteiro para ela. */
  switchTo: (id: string) => void;
  /** Avisa que a lista mudou (criou, renomeou, apagou) para a casca redesenhar o botão. */
  refreshed: (profiles: Profile[]) => void;
}

const errorText = (err: unknown, fallback: string): string =>
  err instanceof Error && err.message ? err.message : fallback;

function PickerDialog({
  profiles,
  current,
  actions,
  onClose,
}: {
  profiles: Profile[];
  current: string;
  actions: ProfileActions;
  onClose: () => void;
}) {
  return (
    <Dialog
      open
      onClose={onClose}
      title="Quem está assistindo?"
      description="Cada pessoa tem a própria lista, o próprio histórico e as próprias sugestões."
      className="nw-profile-picker"
    >
      <ul className="nw-profile-grid" aria-label="Perfis">
        {profiles.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className="nw-profile-tile"
              aria-current={p.id === current ? 'true' : undefined}
              onClick={() => {
                onClose();
                actions.switchTo(p.id);
              }}
            >
              <span aria-hidden>
                <Avatar name={p.name} size={88} ring={p.id === current} />
              </span>
              <Text as="span" weight="strong">
                {p.name}
              </Text>
            </button>
          </li>
        ))}
      </ul>
      <Stack direction="row" justify="center">
        <Button
          variant="ghost"
          iconStart={<Icon name="sliders" size="sm" />}
          onClick={() => {
            onClose();
            openProfilesManager(current, actions);
          }}
        >
          Gerenciar perfis
        </Button>
      </Stack>
    </Dialog>
  );
}

export const openProfilePicker = (profiles: Profile[], current: string, actions: ProfileActions): void => {
  openOverlay((close) => <PickerDialog profiles={profiles} current={current} actions={actions} onClose={close} />);
};

function ProfileRow({
  profile,
  current,
  busy,
  onRename,
  onDelete,
}: {
  profile: Profile;
  current: string;
  busy: boolean;
  onRename: (name: string) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(profile.name);
  const dirty = name.trim() !== profile.name && name.trim().length > 0;
  return (
    <li className="nw-profile-row">
      <span aria-hidden className="nw-profile-row__avatar">
        <Avatar name={name.trim() || profile.name} size={40} />
      </span>
      <TextField
        label={profile.main ? `Nome do perfil principal` : profile.id === current ? `Nome do perfil em uso` : `Nome do perfil ${profile.name}`}
        value={name}
        maxLength={30}
        onChange={(e) => setName(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && dirty && !busy) onRename(name.trim());
        }}
      />
      <Button
        variant="secondary"
        size="sm"
        aria-label={`Salvar o nome de ${profile.name}`}
        disabled={!dirty || busy}
        onClick={() => onRename(name.trim())}
      >
        Salvar
      </Button>
      {!profile.main && (
        <div className="nw-profile-row__danger">
          <ConfirmButton
            variant="ghost"
            size="sm"
            disabled={busy}
            aria-label={`Apagar o perfil ${profile.name}`}
            ask={`Apagar ${profile.name}? A lista, o histórico e onde parou somem junto.`}
            confirmLabel="Apagar"
            onConfirm={onDelete}
          >
            Apagar perfil
          </ConfirmButton>
        </div>
      )}
    </li>
  );
}

function ManagerDialog({
  current,
  actions,
  onClose,
}: {
  current: string;
  actions: ProfileActions;
  onClose: () => void;
}) {
  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      listProfiles()
        .then((r) => {
          setProfiles(r.items);
          actions.refreshed(r.items);
        })
        .catch((err: unknown) => showToast(errorText(err, 'Não foi possível carregar os perfis'))),
    [actions],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const run = (task: () => Promise<unknown>, done: string) => {
    setBusy(true);
    task()
      .then(() => {
        showToast(done);
        return load();
      })
      .catch((err: unknown) => showToast(errorText(err, 'Não deu certo, tente de novo')))
      .finally(() => setBusy(false));
  };

  const add = () => {
    const name = newName.trim();
    if (!name || busy) return;
    run(async () => {
      await createProfile(name);
      setNewName('');
    }, `${name} entrou na casa`);
  };

  const remove = (p: Profile) => {
    if (p.id === current) {
      // Quem está em uso sai: o aparelho volta para o principal depois de apagar.
      setBusy(true);
      deleteProfile(p.id)
        .then(() => actions.switchTo(DEFAULT_PROFILE))
        .catch((err: unknown) => {
          setBusy(false);
          showToast(errorText(err, 'Não foi possível apagar'));
        });
      return;
    }
    run(() => deleteProfile(p.id), `${p.name} saiu da casa, com a lista e o histórico`);
  };

  const full = (profiles?.length ?? 0) >= MAX_PROFILES;
  return (
    <Dialog
      open
      onClose={onClose}
      title="Perfis da casa"
      description="Cada perfil guarda a própria lista, histórico, onde parou e sugestões. Listas compartilhadas, fontes e canais são de todo mundo."
      footer={
        <Button variant="ghost" onClick={onClose}>
          Fechar
        </Button>
      }
    >
      <Stack gap="md">
        <ul className="nw-profile-rows" aria-busy={profiles === null}>
          {(profiles ?? []).map((p) => (
            <ProfileRow
              key={p.id}
              profile={p}
              current={current}
              busy={busy}
              onRename={(name) => run(() => renameProfile(p.id, name), 'Nome salvo')}
              onDelete={() => remove(p)}
            />
          ))}
        </ul>
        {full ? (
          <Text tone="dim">A casa já tem {MAX_PROFILES} perfis. Apague um para criar outro.</Text>
        ) : (
          <div className="nw-profile-new">
            <TextField
              label="Novo perfil"
              placeholder="Nome de quem vai assistir"
              value={newName}
              maxLength={30}
              onChange={(e) => setNewName(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') add();
              }}
            />
            <Button
              iconStart={<Icon name="plus" size="sm" />}
              disabled={!newName.trim() || busy || profiles === null}
              onClick={add}
            >
              Criar
            </Button>
          </div>
        )}
      </Stack>
    </Dialog>
  );
}

export const openProfilesManager = (current: string, actions: ProfileActions): void => {
  openOverlay((close) => <ManagerDialog current={current} actions={actions} onClose={close} />);
};

/** Avatar de quem está assistindo, na barra superior: troca de pessoa e abre o gerenciamento. */
export function ProfileButton({
  profiles,
  current,
  actions,
}: {
  profiles: Profile[];
  current: string;
  actions: ProfileActions;
}) {
  const me = profiles.find((p) => p.id === current) ?? profiles.find((p) => p.main);
  if (!me) return null;
  const others = profiles.filter((p) => p.id !== me.id);
  return (
    <DropdownMenu>
      <DropdownMenu.Trigger
        className="nw-profile-trigger"
        aria-label={`Perfil: ${me.name}. Trocar ou gerenciar perfis`}
        title={me.name}
      >
        <Avatar name={me.name} size={32} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="end">
        <DropdownMenu.Label>Assistindo como {me.name}</DropdownMenu.Label>
        {others.length > 0 && <DropdownMenu.Separator />}
        {others.map((p) => (
          <DropdownMenu.Item key={p.id} onSelect={() => actions.switchTo(p.id)}>
            <Stack direction="row" gap="sm" align="center">
              <span aria-hidden>
                <Avatar name={p.name} size={24} />
              </span>
              <span>{p.name}</span>
            </Stack>
          </DropdownMenu.Item>
        ))}
        <DropdownMenu.Separator />
        <DropdownMenu.Item onSelect={() => openProfilesManager(me.id, actions)}>
          {profiles.length > 1 ? 'Gerenciar perfis' : 'Adicionar perfil'}
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}
