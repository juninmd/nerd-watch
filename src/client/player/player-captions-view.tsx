import { Button, Dialog, RadioGroup, Select, Stack, Switch, Text } from '@juninmd/sonido';
import { type CSSProperties, type DragEvent, useEffect, useRef } from 'react';
import { getCaptions } from './player-dock.ts';
import { OFF } from './player-captions-model.ts';
import { formatOffset, OFFSET_BIG_STEP_MS, OFFSET_STEP_MS } from './player-captions-offset.ts';
import { CAPTION_BACKGROUNDS, type CaptionStyle, captionStyleVars } from './player-captions-prefs.ts';
import { usePlayerUi } from './player-ui-store.ts';

/** Botão CC e menu de legendas. Não decide nada: lê o estado do controlador (player-captions.ts) e devolve ações. */

const ACCEPT = '.srt,.vtt,.ass,.ssa,text/vtt,application/x-subrip';

const OFFSET_BUTTONS: Array<[string, number | 'reset']> = [
  [`−${OFFSET_BIG_STEP_MS} ms`, -OFFSET_BIG_STEP_MS],
  [`−${OFFSET_STEP_MS} ms`, -OFFSET_STEP_MS],
  ['Zerar', 'reset'],
  [`+${OFFSET_STEP_MS} ms`, OFFSET_STEP_MS],
  [`+${OFFSET_BIG_STEP_MS} ms`, OFFSET_BIG_STEP_MS],
];

const SIZE_OPTIONS = [
  { value: 'sm', label: 'Pequena' },
  { value: 'md', label: 'Média' },
  { value: 'lg', label: 'Grande' },
  { value: 'xl', label: 'Muito grande' },
];
const BACKGROUND_OPTIONS = CAPTION_BACKGROUNDS.map((b) => ({ value: String(b), label: `${b}%` }));
const COLOR_OPTIONS = [
  { value: 'white', label: 'Branca' },
  { value: 'yellow', label: 'Amarela' },
];

/** Região de aviso estável: limpa e reescreve a cada aviso, para o leitor repetir até um texto igual ao anterior. */
function CaptionsAnnouncer({ text, seq }: { text: string; seq: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || seq === 0) return;
    el.textContent = '';
    queueMicrotask(() => {
      el.textContent = text;
    });
  }, [text, seq]);
  return <span ref={ref} className="sn-visually-hidden" role="status" aria-live="polite" />;
}

export function CaptionsControl({ className }: { className?: string }) {
  usePlayerUi();
  const captions = getCaptions();
  const fileRef = useRef<HTMLInputElement>(null);
  if (!captions) return null;
  const vm = captions.view();
  const { actions } = captions;
  const open = captions.isOpen();
  const live = captions.announcement();
  const setStyle = (patch: Partial<CaptionStyle>) => actions.style({ ...vm.style, ...patch });
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (file) actions.pickFile(file);
  };

  return (
    <div className={className}>
      <Button
        className="min-h-[var(--sn-hit)] min-w-[var(--sn-hit)] [.watch-stage_&]:bg-[rgb(0_0_0/0.55)] [.watch-stage_&]:text-white data-[active=true]:text-[color:var(--sn-color-accent)]"
        variant="ghost"
        size="sm"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`CC — Legendas: ${vm.currentLabel}`}
        data-active={String(vm.current !== OFF)}
        onClick={() => captions.setOpen(!open)}
      >
        CC
      </Button>
      <CaptionsAnnouncer text={live.text} seq={live.seq} />
      <Dialog open={open} onClose={() => captions.setOpen(false)} title="Legendas" className="captions-dialog">
        <RadioGroup
          label="Legenda"
          value={vm.current}
          onChange={actions.select}
          options={[
            { value: OFF, label: 'Desligadas' },
            ...vm.options.map((o) => ({ value: o.id, label: o.label, description: o.detail || undefined })),
          ]}
        />
        <Stack gap="sm" wrap>
          {vm.canSearch && (
            <Button
              variant="secondary"
              size="sm"
              disabled={vm.searchBusy}
              loading={vm.searchBusy}
              onClick={actions.search}
            >
              {vm.searchBusy ? 'Buscando legendas…' : 'Buscar legendas'}
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
            Arquivo .srt ou .vtt…
          </Button>
        </Stack>
        {vm.message && (
          <Text as="p" tone="dim" role="status">
            {vm.message}
          </Text>
        )}
        <Text
          as="div"
          tone="dim"
          className="border border-dashed border-[color:var(--sn-color-border)] p-[var(--sn-space-2-5)]"
          onDragOver={(e) => e.preventDefault()}
          onDrop={onDrop}
        >
          Ou arraste um arquivo .srt ou .vtt para cá
        </Text>
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPT}
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) actions.pickFile(file);
          }}
        />
        <Stack gap="md" className="py-[var(--sn-space-2)]">
          <Switch label="Sincronizar pelas falas" description={vm.speechText} checked={vm.speechOn} onChange={actions.speech} />
          {vm.current !== OFF && vm.options.length > 1 && (
            <Select
              label="Segunda legenda (para estudar idiomas)"
              options={[{ value: OFF, label: 'Nenhuma' }, ...vm.options.filter((o) => o.id !== vm.current).map((o) => ({ value: o.id, label: `${o.label} · ${o.detail}` }))]}
              value={vm.second}
              disabled={vm.secondBusy}
              onChange={actions.second}
            />
          )}
          {vm.secondNote && (
            <Text as="p" tone="dim" role="status">
              {vm.secondNote}
            </Text>
          )}
        </Stack>
        <Stack as="fieldset" direction="row" gap="sm" align="center" wrap aria-label="Sincronia da legenda. Mais atrasa a legenda, menos adianta." className="m-0 min-w-0 border-0">
          <span>
            Sincronia <output>{formatOffset(vm.offsetMs)}</output>
          </span>
          {OFFSET_BUTTONS.map(([label, delta]) => (
            <Button key={label} variant="ghost" size="sm" onClick={() => actions.offset(delta)}>
              {label}
            </Button>
          ))}
        </Stack>
        {vm.current !== OFF && vm.options.length > 1 && (
          <Select
            label="Alinhar pelos tempos de…"
            options={[{ value: '', label: 'Escolha uma legenda de referência' }, ...vm.options.filter((o) => o.id !== vm.current).map((o) => ({ value: o.id, label: `${o.label} · ${o.detail}` }))]}
            value=""
            onChange={(v) => v && actions.syncWith(v)}
          />
        )}
        <div
          className="grid min-h-24 place-items-[end_center] bg-[linear-gradient(135deg,rgb(27_39_53),rgb(74_106_138)_55%,rgb(217_212_199))] p-[var(--sn-space-3)]"
          style={captionStyleVars(vm.style) as CSSProperties}
          aria-hidden="true"
        >
          <span className="grid justify-items-center gap-1">
            {vm.second !== OFF && <span className="captions-preview__cue captions-preview__cue--second">This is the second subtitle.</span>}
            <span className="captions-preview__cue">Assim fica a legenda sobre o vídeo.</span>
          </span>
        </div>
        <Stack as="fieldset" direction="row" gap="sm" align="center" wrap aria-label="Aparência da legenda" className="m-0 min-w-0 border-0">
          <Select
            label="Tamanho"
            options={SIZE_OPTIONS}
            value={vm.style.size}
            onChange={(v) => setStyle({ size: v as CaptionStyle['size'] })}
          />
          <Select
            label="Fundo"
            options={BACKGROUND_OPTIONS}
            value={String(vm.style.background)}
            onChange={(v) => setStyle({ background: Number(v) as CaptionStyle['background'] })}
          />
          <Select
            label="Cor"
            options={COLOR_OPTIONS}
            value={vm.style.color}
            onChange={(v) => setStyle({ color: v as CaptionStyle['color'] })}
          />
        </Stack>
      </Dialog>
    </div>
  );
}
