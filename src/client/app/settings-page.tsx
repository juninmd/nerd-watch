import { Badge, Button, Card, EmptyState, Grid, PageHeader, RadioGroup, SearchField, Stack, Text } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { type HealthResponse, health } from '../api/index.ts';
import { resolveVersionStatus, type VersionStatus } from '../platform/version-info.ts';
import { Icon } from '../ui/icon.tsx';
import { HideCard } from './hide-card.tsx';
import { logout } from './logout.ts';
import { openReportIssue } from './report-issue.ts';
import { SectionHead } from './section-head.tsx';
import { matchSettings, notifySummary } from './settings-model.ts';
import { seasonEnabled, setSeasonEnabled } from './season-store.ts';
import { openShortcutHelp } from './shortcuts.ts';
import { DEFAULT_THEME, getThemePref, onThemeChange, setThemePref, THEME_LABEL, THEME_OPTIONS, type ThemePref } from './theme.ts';

function ThemeCard() {
  const [pref, setPref] = useState<ThemePref>(getThemePref);
  // O botão de tema da barra superior também muda a preferência: o cartão acompanha.
  useEffect(() => onThemeChange(setPref), []);
  return (
    <Card padding="md">
      <SectionHead icon="moon" title="Aparência" text={`${THEME_LABEL[DEFAULT_THEME]} é o padrão. “Sistema” acompanha o seu aparelho.`} />
      <RadioGroup label="Tema" options={THEME_OPTIONS.map((t) => ({ value: t.id, label: t.label }))} value={pref} onChange={setThemePref} />
    </Card>
  );
}

function SeasonCard() {
  const [on, setOn] = useState(seasonEnabled);
  return (
    <Card padding="md">
      <SectionHead icon="star" title="Datas comemorativas" text="Natal, Ano Novo, Carnaval, Halloween e outros feriados ganham um emoji na marca e uma chuva leve de enfeites." />
      <RadioGroup
        label="Datas comemorativas"
        options={[
          { value: 'on', label: 'Ligadas' },
          { value: 'off', label: 'Desligadas' },
        ]}
        value={on ? 'on' : 'off'}
        onChange={(v) => {
          setSeasonEnabled(v === 'on');
          setOn(v === 'on');
        }}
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
      {status.notifyEnabled ? 'Ligados' : 'Desligados'}
    </Badge>
  ) : undefined;
  return (
    <Card padding="md">
      <SectionHead icon="bell" title="Avisos de lançamento" text={text} badge={badge} />
      <Text as="p" tone="dim" size="sm">
        Os destinos ficam no <code>.env</code>, nunca no navegador: configure em <a href="#/credentials">Credenciais</a>. A antecedência (0 a 7
        dias) vai em <code>NOTIFY_LEAD_DAYS</code>. Detalhes em docs/providers/notifications.md.
      </Text>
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
      <SectionHead icon="download" title="Versão do app" text={text} />
      {latest && (
        <Stack direction="row" gap="sm">
          {/* Link, não botão: o desktop abre `a[href]` externo no navegador do sistema. */}
          <Button
            href={latest.url}
            target="_blank"
            rel="noopener noreferrer"
            iconStart={<Icon name="download" size="sm" />}
          >
            Baixar v{latest.version}
          </Button>
        </Stack>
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
      <Stack direction="row" gap="sm">
        <Button variant="ghost" iconStart={<Icon name="logout" size="sm" />} loading={busy} onClick={exit}>
          Sair
        </Button>
      </Stack>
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
    <Stack gap="lg">
      <PageHeader
        variant="plain"
        titleAs="h1"
        title="Ajustes e avisos"
        description="Aparência, atalhos e o estado dos avisos de lançamento."
      />
      <SearchField label="Buscar nos ajustes" value={query} onChange={setQuery} placeholder="tema, avisos, versão…" autoComplete="off" />
      {!anyShown && <EmptyState icon={<Icon name="search" />} title={`Nenhum ajuste para "${query}"`} />}
      <Grid min="340px" gap="md">
        {shown.has('theme') && (
          <>
            <ThemeCard />
            <SeasonCard />
          </>
        )}
        {shown.has('shortcuts') && (
          <Card padding="md">
            <SectionHead icon="keyboard" title="Atalhos de teclado" text="Ctrl K abre a paleta; g + letra vai a uma tela; ? lista todos." />
            <Stack direction="row" gap="sm">
              <Button variant="ghost" iconStart={<Icon name="keyboard" size="sm" />} onClick={openShortcutHelp}>
                Ver atalhos
              </Button>
            </Stack>
          </Card>
        )}
        {shown.has('hide') && <HideCard />}
        {shown.has('notify') && <NotifyCard status={status} />}
        {shown.has('version') && <VersionCard />}
        {shown.has('report') && (
          <Card padding="md">
            <SectionHead icon="alert" title="Relatar problema" text="Abre uma issue no GitHub já com a versão, a tela e o navegador. Você revisa antes de enviar." />
            <Stack direction="row" gap="sm">
              <Button variant="ghost" iconStart={<Icon name="send" size="sm" />} onClick={() => void openReportIssue()}>
                Relatar problema
              </Button>
            </Stack>
          </Card>
        )}
        {shown.has('session') && sessionOn && <SessionCard />}
      </Grid>
    </Stack>
  );
}
