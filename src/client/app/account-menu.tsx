import { Avatar, DropdownMenu } from '@juninmd/sonido';
import { Icon } from '../ui/icon.tsx';
import { activeProfile, type Profile } from './profile.ts';
import { openProfilesManager, type ProfileActions } from './profiles-ui.tsx';

export interface AccountMenuProps {
  profiles: Profile[];
  profileId: string;
  profileActions: ProfileActions;
  onSettings: () => void;
  onShortcuts: () => void;
  /** Ausente no desktop: lá não há origem web para um link abrir. */
  onCopyLink?: () => void;
  /** Só existe quando o servidor pede token (sem token não há sessão para encerrar). */
  onLogout?: () => void;
}

/** Menu do avatar: troca de perfil e tudo que não é destino (ajustes, atalhos, link da tela, sair). */
export function AccountMenu({ profiles, profileId, profileActions, onSettings, onShortcuts, onCopyLink, onLogout }: AccountMenuProps) {
  const me = activeProfile(profiles, profileId);
  const others = profiles.filter((p) => p.id !== me?.id);
  return (
    <DropdownMenu>
      <DropdownMenu.Trigger className="topbar__account" aria-label={me ? `Conta: ${me.name}` : 'Conta e ajustes'} title={me?.name ?? 'Conta e ajustes'}>
        {me ? <Avatar name={me.name} size={34} /> : <Icon name="users" />}
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="end">
        {me && <DropdownMenu.Label>Assistindo como {me.name}</DropdownMenu.Label>}
        {others.map((p) => (
          <DropdownMenu.Item key={p.id} onSelect={() => profileActions.switchTo(p.id)}>
            <span aria-hidden>
              <Avatar name={p.name} size={24} />
            </span>
            {p.name}
          </DropdownMenu.Item>
        ))}
        {me && (
          <DropdownMenu.Item onSelect={() => openProfilesManager(me.id, profileActions)}>
            <Icon name="users" size="sm" />
            {others.length > 0 ? 'Gerenciar perfis' : 'Adicionar perfil'}
          </DropdownMenu.Item>
        )}
        {me && <DropdownMenu.Separator />}
        <DropdownMenu.Item onSelect={onSettings}>
          <Icon name="sliders" size="sm" />
          Ajustes
        </DropdownMenu.Item>
        <DropdownMenu.Item onSelect={onShortcuts}>
          <Icon name="keyboard" size="sm" />
          Atalhos de teclado
        </DropdownMenu.Item>
        {onCopyLink && (
          <DropdownMenu.Item onSelect={onCopyLink}>
            <Icon name="link" size="sm" />
            Copiar link desta tela
          </DropdownMenu.Item>
        )}
        {onLogout && (
          <>
            <DropdownMenu.Separator />
            <DropdownMenu.Item onSelect={onLogout}>
              <Icon name="logout" size="sm" />
              Sair
            </DropdownMenu.Item>
          </>
        )}
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}
