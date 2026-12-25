import { cueStarts, estimateOffset } from '../../shared/subtitles/sync.ts';
import { markSecondary, secondChoice } from './player-captions-dual.ts';
import { OFF } from './player-captions-model.ts';
import type { CaptionOption } from './player-captions-options.ts';
import { createTrackSlot } from './player-captions-track.ts';

/**
 * A segunda legenda na tela (estudo de idiomas). Segue a principal: o atraso da principal vale para ela também,
 * mais o deslocamento entre as duas, achado comparando os tempos das falas (as duas podem vir de releases diferentes).
 */

/** Estado da legenda principal que a segunda precisa conhecer. */
export interface PrimaryCaption {
  options: CaptionOption[];
  /** Id da principal, ou `off`. */
  current: string;
  /** WebVTT da principal, sem atraso. */
  vtt: string;
  offsetMs: number;
  /** Idioma guardado para a segunda. */
  language: string | null;
}

export interface SecondCaption {
  current(): string;
  /** Aviso para o menu (ex.: não deu para alinhar com a principal). */
  note(): string;
  busy(): boolean;
  /** A principal mudou de atraso. */
  shift(primaryOffsetMs: number): void;
  /** Tira da tela (a principal vai trocar ou desligou); a escolha continua lembrada para quando ela voltar. */
  hide(): void;
  /** A principal está na tela: mostra a segunda escolhida (ou a do idioma guardado), alinhada a ela. */
  follow(primary: PrimaryCaption): void;
  /** Escolha no menu (`off` tira). */
  choose(id: string, primary: PrimaryCaption): void;
  /** Vídeo novo: esquece escolha e cache. */
  reset(): void;
}

export const createSecondCaption = (opts: { video(): HTMLVideoElement | null; onChange(): void }): SecondCaption => {
  const slot = createTrackSlot();
  /** Texto já baixado neste vídeo: trocar a principal não baixa a segunda de novo (cota das fontes de legenda). */
  const cache = new Map<string, string>();
  let chosen: string | null = null;
  let id = OFF;
  let relative = 0;
  /** Atraso atual da principal; lido na hora de montar, para uma mudança durante o download não se perder. */
  let primaryOffset = 0;
  let note = '';
  let busy = false;
  let token = 0;

  const hide = (): void => {
    token++;
    slot.drop();
    id = OFF;
    relative = 0;
    note = '';
    busy = false;
  };

  const show = async (option: CaptionOption, p: PrimaryCaption): Promise<void> => {
    hide();
    const el = opts.video();
    if (!el) return;
    const mine = token;
    primaryOffset = p.offsetMs;
    busy = true;
    opts.onChange();
    let vtt = cache.get(option.id);
    if (vtt === undefined) {
      try {
        vtt = await option.load();
        cache.set(option.id, vtt);
      } catch {
        if (mine !== token) return;
        busy = false;
        note = 'não foi possível carregar a segunda legenda';
        opts.onChange();
        return;
      }
    }
    if (mine !== token) return;
    const aligned = p.vtt ? estimateOffset(cueStarts(p.vtt), cueStarts(vtt)) : null;
    relative = aligned?.offsetMs ?? 0;
    const track = await slot.attach(el, markSecondary(vtt), option.label, option.code, primaryOffset + relative);
    if (mine !== token) {
      if (track) slot.dropIf(track);
      return;
    }
    busy = false;
    if (!track) {
      note = 'não foi possível usar a segunda legenda';
      opts.onChange();
      return;
    }
    id = option.id;
    // Sem acordo entre as duas, a segunda fica com o atraso da principal; a pessoa fica sabendo.
    note = aligned ? '' : 'não deu para alinhar a segunda legenda com a principal; ela pode estar fora do tempo';
    opts.onChange();
  };

  /** Opção que serve de segunda agora: a escolhida, senão a do idioma guardado; nunca a principal nem o mesmo idioma. */
  const target = (p: PrimaryCaption): CaptionOption | null => {
    if (p.current === OFF) return null;
    const wanted = chosen ?? secondChoice(p.options, p.language, p.current);
    const option = p.options.find((o) => o.id === wanted);
    const main = p.options.find((o) => o.id === p.current);
    if (!option || option.id === p.current || (option.code && option.code === main?.code)) return null;
    return option;
  };

  const hideAndPaint = (): void => {
    hide();
    opts.onChange();
  };

  return {
    current: () => id,
    note: () => note,
    busy: () => busy,
    shift: (primaryOffsetMs) => {
      primaryOffset = primaryOffsetMs;
      slot.shift(primaryOffset + relative);
    },
    hide: hideAndPaint,
    follow: (p) => {
      const option = target(p);
      if (option) void show(option, p);
      else if (id !== OFF || busy) hideAndPaint();
    },
    choose: (choice, p) => {
      chosen = choice === OFF ? null : choice;
      const option = choice === OFF ? null : target(p);
      if (option) void show(option, p);
      else hideAndPaint();
    },
    reset: () => {
      hide();
      cache.clear();
      chosen = null;
    },
  };
};
