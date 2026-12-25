import { Alert, Button, Card, Dialog, Select, Slider, Stack, Text } from '@juninmd/sonido';
import { useEffect, useRef, useState } from 'react';
import type { CastSessionDto } from '../api/cast.ts';
import { Icon } from '../ui/icon.tsx';
import { openDialog } from '../app/open-dialog.ts';
import { CAST_SEEK_STEP_S, type CastController, type CastState } from './player-cast.ts';
import { formatDeviceSubtitle, remotePlaybackView } from './player-cast-model.ts';
import { usePlayerUi } from './player-ui-store.ts';

/** Arrastar a barra manda um seek só quando o usuário para de mexer (antes era o `change` do range nativo). */
const SEEK_SETTLE_MS = 350;

function RemoteControl({ cast, s, active }: { cast: CastController; s: CastState; active: CastSessionDto }) {
  const view = remotePlaybackView(s.playback);
  const [draft, setDraft] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const onSeek = (v: number) => {
    setDraft(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setDraft(null);
      cast.seekRatio(v / 1000);
    }, SEEK_SETTLE_MS);
  };
  return (
    <Card padding="md">
      <Stack direction="column" gap="md">
        <Stack direction="row" justify="between" gap="sm" wrap={false}>
          <Stack gap="xs">
            <Text as="b" weight="strong">{active.device?.name ?? 'TV na rede local'}</Text>
            <Text tone="dim">{view.statusLabel}</Text>
          </Stack>
          <Button
            variant="ghost"
            size="sm"
            disabled={s.busy}
            iconStart={<Icon name="stop" size="sm" />}
            onClick={() => void cast.stop()}
          >
            Parar
          </Button>
        </Stack>
        {view.hasDuration ? (
          <Slider
            label="Posição na TV"
            min={0}
            max={1000}
            value={draft ?? view.sliderValue}
            format={() => view.timeLabel}
            onChange={onSeek}
          />
        ) : (
          <Text tone="dim" numeric>{view.timeLabel}</Text>
        )}
        <Stack direction="row" justify="center" gap="sm">
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Voltar ${CAST_SEEK_STEP_S} segundos`}
            disabled={s.busy}
            iconStart={<Icon name="replay10" size="sm" />}
            onClick={() => cast.seekBy(-CAST_SEEK_STEP_S)}
          >
            -10s
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={s.busy}
            iconStart={<Icon name={view.playing ? 'pause' : 'play'} size="sm" />}
            onClick={view.playing ? cast.pause : cast.play}
          >
            {view.playing ? 'Pausar' : 'Reproduzir'}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Avançar ${CAST_SEEK_STEP_S} segundos`}
            disabled={s.busy}
            iconStart={<Icon name="forward10" size="sm" />}
            onClick={() => cast.seekBy(CAST_SEEK_STEP_S)}
          >
            +10s
          </Button>
        </Stack>
      </Stack>
    </Card>
  );
}

function QrSection({ cast, s }: { cast: CastController; s: CastState }) {
  const active = s.session;
  if (!active) {
    return (
      <Stack gap="sm">
        <Text as="h3" weight="strong" tone="dim">Navegador da TV ou QR Code</Text>
        <Text as="p" tone="dim">
          Funciona em qualquer Smart TV (mesmo sem DLNA), Apple TV, Fire TV ou celular no mesmo Wi-Fi.
        </Text>
        <Button
          variant="ghost"
          size="sm"
          disabled={s.busy}
          iconStart={<Icon name="monitor" size="sm" />}
          onClick={() => void cast.launch()}
        >
          Gerar QR Code e link na rede local
        </Button>
      </Stack>
    );
  }
  return (
    <Stack gap="sm">
      <Stack direction="row" justify="between" gap="sm" wrap={false}>
        <Text as="h3" weight="strong" tone="dim">Link e QR Code na rede local</Text>
        {!active.device && (
          <Button variant="ghost" size="sm" disabled={s.busy} onClick={() => void cast.stop()}>
            Encerrar link
          </Button>
        )}
      </Stack>
      <Card padding="md">
        <Stack direction="row" gap="md" align="center" wrap>
          <img className="cast-qr-img" src={active.qrDataUrl} alt="QR Code para abrir o vídeo na TV" />
          <Stack gap="sm">
            <Text as="p" tone="dim" size="sm" className="cast-url">{active.watchUrl}</Text>
            <Stack direction="row" gap="sm" align="stretch">
              <Button variant="primary" size="sm" onClick={() => cast.copy('watch')}>
                Copiar link da TV
              </Button>
              <Button variant="ghost" size="sm" onClick={() => cast.copy('media')}>
                Link direto (VLC/Kodi)
              </Button>
            </Stack>
          </Stack>
        </Stack>
      </Card>
    </Stack>
  );
}

function DeviceList({ cast, s }: { cast: CastController; s: CastState }) {
  if (s.scanning) return <Text as="p" tone="dim">Procurando TVs na sua rede Wi-Fi…</Text>;
  if (s.devices.length === 0) {
    return (
      <Text as="p" tone="dim">
        Nenhuma TV DLNA encontrada automaticamente. Confirme se o computador e a TV estão no mesmo Wi-Fi ou use o QR
        Code abaixo.
      </Text>
    );
  }
  return (
    <Stack as="ul" gap="sm">
      {s.devices.map((dev) => (
        <Card as="li" key={dev.id} padding="sm">
          <Stack direction="row" justify="between" align="center" gap="md">
            <Stack gap="xs">
              <Text weight="strong">{dev.name}</Text>
              <Text as="small" tone="dim">{formatDeviceSubtitle(dev)}</Text>
            </Stack>
            <Button
              variant="primary"
              size="sm"
              disabled={s.busy}
              aria-label={`Enviar para ${dev.name}`}
              onClick={() => void cast.launch(dev.id)}
            >
              Enviar
            </Button>
          </Stack>
        </Card>
      ))}
    </Stack>
  );
}

function CastDialog({ cast, onClose }: { cast: CastController; onClose(): void }) {
  usePlayerUi();
  const s = cast.state();
  return (
    <Dialog open onClose={onClose} title="Enviar para a TV" className="cast-dialog">
      <Stack gap="lg">
        {s.item && <Text as="p" tone="dim">{s.item.title}</Text>}
        {s.errorMsg && <Alert tone="danger">{s.errorMsg}</Alert>}
        {s.interfaces.length > 1 && (
          <Select
            label="Rede local"
            value={s.selectedHost}
            onChange={cast.setHost}
            options={s.interfaces.map((i) => ({ value: i.address, label: `${i.address} (${i.name})` }))}
          />
        )}
        {s.session?.device && <RemoteControl cast={cast} s={s} active={s.session} />}
        <Stack gap="sm">
          <Stack direction="row" justify="between" gap="sm" wrap={false}>
            <Text as="h3" weight="strong" tone="dim">TVs encontradas no Wi-Fi</Text>
            <Button
              variant="ghost"
              size="sm"
              disabled={s.scanning}
              iconStart={<Icon name="refresh" size="sm" />}
              onClick={() => void cast.scan()}
            >
              Buscar
            </Button>
          </Stack>
          <DeviceList cast={cast} s={s} />
        </Stack>
        <QrSection cast={cast} s={s} />
        {s.hasNative && (
          <Stack gap="sm">
            <Button variant="ghost" size="sm" iconStart={<Icon name="cast" size="sm" />} onClick={cast.native}>
              Transmitir pelo navegador (AirPlay / Chromecast)
            </Button>
          </Stack>
        )}
      </Stack>
    </Dialog>
  );
}

/** Abre o diálogo na camada de overlays (o foco volta ao botão de transmitir); fechar avisa o controlador. */
export const openCastDialog = (cast: CastController): (() => void) =>
  openDialog(() => <CastDialog cast={cast} onClose={() => cast.closed()} />);
