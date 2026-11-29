import { Badge, Button, Card, EmptyState, RadioGroup, SearchField } from '@juninmd/sonido';
import { type ReactNode, useEffect, useState } from 'react';
import { type HealthResponse, health } from '../api/index.ts';
import { resolveVersionStatus, type VersionStatus } from '../platform/version-info.ts';
import { Icon } from '../ui/icon.tsx';
import type { IconName } from '../ui/icons.ts';
import { HideCard } from './hide-card.tsx';
import { logout } from './logout.ts';
import { openReportIssue } from './report-issue.ts';
import { matchSettings, notifySummary } from './settings-model.ts';
import { openShortcutHelp } from './shortcuts.ts';
import { getThemePref, onThemeChange, setThemePref, THEME_LABEL, THEME_PREFS, type ThemePref } from './theme.ts';

/** Cabeçalho comum dos cartões: ícone, título e a frase de estado; `badge` fica à direita. */
function SectionHead({ icon, title, text, badge }: { icon: IconName; title: string; text: ReactNode; badge?: ReactNode }) {
  return (
    <div className="conn-head">
      <span className="conn-ic">
        <Icon name={icon} />
      </span>
      <div>
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
      {badge}
    </div>
  );
}

function ThemeCard() {
  const [pref, setPref] = useState<ThemePref>(getThemePref);
  // O botão de tema da barra superior também muda a preferência: o cartão acompanha.
  useEffect(() => onThemeChange(setPref), []);
  return (
    <Card padding="md">
      <SectionHead icon="moon" title="Tema" text='Escuro é o padrão. "Sistema" acompanha o seu aparelho.' />
      <RadioGroup
        label="Tema"
        options={THEME_PREFS.map((p) => ({ value: p, label: THEME_LABEL[p] }))}
        value={pref}
        onChange={setThemePref}
      />
    </Card>
  );
}

function NotifyCard({ status }: { status: HealthResponse | null | 'error' }) {
  const ready = status !== null && status !== 'error';
  const text =
    status === null ? 'Consultando o servidor…' : status === 'error' ? 'Não foi possível consultar o servidor.' : notifySummary(status.notifyEnabled, status.notifyLeadDays);
  const badge = ready ? (
    <Badge tone={status.notifyEnabled ? 'success' : 'neutral'} dot>
      {status.notifyEnabled ? 'ligados' : 'desligados'}
    </Badge>
  ) : undefined;
  return (
    <Card padding="md">
      <SectionHead icon="bell" title="Avisos de lançamento" text={text} badge={badge} />
      <p className="hint">
        Os destinos ficam no <code>.env</code>, nunca no navegador: edite em <a href="#/credentials">Credenciais</a> ou direto no arquivo. A
        antecedência (0 a 7 dias) só pelo <code>.env</code>: <code>NOTIFY_WEBHOOK_URL</code>, <code>NOTIFY_NTFY_URL</code>,{' '}
        <code>NOTIFY_DISCORD_WEBHOOK_URL</code>, <code>NOTIFY_TELEGRAM_*</code> e <code>NOTIFY_LEAD_DAYS</code>. Detalhes em
        docs/providers/notifications.md.
      </p>
    </Card>
  );
}

function VersionCard() {
  const [status, setStatus] = useState<VersionStatus | null | 'loading'>('loading');
  useEffect(() => {
    let alive = true;
    resolveVersionStatus()
      .then((s) => alive && setStatus(s))
      .catch(() => alive && setStatus(null));
    return () => {
      alive = false;
    };
  }, []);

  const latest = status !== 'loading' && status ? status.latest : null;
  const text =
    status === 'loading'
      ? 'Consultando versão…'
      : status === null
        ? 'Versão indisponível neste momento.'
        : `${status.installed ? 'Versão instalada' : 'Versão do servidor'}: v${status.version}${latest ? ` · disponível: v${latest.version}` : ''}`;
  return (
    <Card padding="md">
      <SectionHead icon="download" title="Versão do app" text={text} badge={latest ? <Badge tone="accent">Nova v{latest.version}</Badge> : undefined} />
      {latest && (
        <div className="sn-card__footer">
          {/* Link, não botão: o desktop abre `a[href]` externo no navegador do sistema. */}
          <Button
            href={latest.url}
            target="_blank"
            rel="noopener noreferrer"
            iconStart={<Icon name="download" size="sm" />}
          >
            Baixar v{latest.version}
          </Button>
        </div>
      )}
    </Card>
  );
}

function SessionCard() {
  const [busy, setBusy] = useState(false);
  const exit = (): void => {
    setBusy(true);
    void logout().finally(() => setBusy(false));
  };
  return (
    <Card padding="md">
      <SectionHead icon="shield" title="Acesso por token" text="Este servidor pede login. Sair encerra a sessão em todos os aparelhos." />
      <div className="sn-card__footer">
        <Button variant="ghost" iconStart={<Icon name="logout" size="sm" />} loading={busy} onClick={exit}>
          Sair
        </Button>
      </div>
    </Card>
  );
}

/** Ajustes e avisos: aparência, atalhos, estado dos avisos de lançamento e sessão. */
export function SettingsPage() {
  const [status, setStatus] = useState<HealthResponse | null | 'error'>(null);
  useEffect(() => {
    let alive = true;
    health()
      .then((h) => alive && setStatus(h))
      .catch(() => alive && setStatus('error'));
    return () => {
      alive = false;
    };
  }, []);
  const [query, setQuery] = useState('');
  const shown = matchSettings(query);
  const sessionOn = status !== null && status !== 'error' && status.accessEnabled;
  const anyShown = [...shown].some((id) => id !== 'session' || sessionOn);

  return (
    <div>
      <header className="view-head">
        <h1 className="view-title">Ajustes e avisos</h1>
        <p className="view-subtitle">Aparência, atalhos e o estado dos avisos de lançamento.</p>
      </header>
      <SearchField className="settings-search" value={query} onChange={setQuery} label="Buscar nos ajustes" placeholder="tema, avisos, versão…" autoComplete="off" />
      {!anyShown && <EmptyState icon={<Icon name="search" />} title={`nenhum ajuste para "${query}"`} />}
      <div className="conn-grid">
        {shown.has('theme') && <ThemeCard />}
        {shown.has('shortcuts') && (
          <Card padding="md">
            <SectionHead icon="keyboard" title="Atalhos de teclado" text="Ctrl K abre a paleta; g + letra vai a uma tela; ? lista todos." />
            <div className="sn-card__footer">
              <Button variant="ghost" iconStart={<Icon name="keyboard" size="sm" />} onClick={openShortcutHelp}>
                Ver atalhos
              </Button>
            </div>
          </Card>
        )}
        {shown.has('hide') && <HideCard />}
        {shown.has('notify') && <NotifyCard status={status} />}
        {shown.has('version') && <VersionCard />}
        {shown.has('report') && (
          <Card padding="md">
            <SectionHead icon="alert" title="Relatar problema" text="Abre uma issue no GitHub já com a versão, a tela e o navegador. Você revisa antes de enviar." />
            <div className="sn-card__footer">
              <Button variant="ghost" iconStart={<Icon name="send" size="sm" />} onClick={() => void openReportIssue()}>
                Relatar problema
              </Button>
            </div>
          </Card>
        )}
        {shown.has('session') && sessionOn && <SessionCard />}
      </div>
    </div>
  );
}
