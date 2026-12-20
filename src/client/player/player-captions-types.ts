import type { CaptionStyle } from './player-captions-prefs.ts';
import type { AddonCaptionTrack, CaptionContext } from './player-captions-model.ts';

/** Contrato entre o controlador de legendas (player-captions.ts) e o menu (player-captions-view.tsx). */

interface CaptionsOption {
  id: string;
  label: string;
  detail: string;
}

/** O que o menu de legendas desenha (player-captions-view.tsx). Não decide nada: só lê. */
export interface CaptionsViewModel {
  current: string;
  currentLabel: string;
  options: CaptionsOption[];
  canSearch: boolean;
  searchBusy: boolean;
  message: string;
  offsetMs: number;
  style: CaptionStyle;
  /** Sincronia pela fala ligada, e a frase do estado dela. */
  speechOn: boolean;
  speechText: string;
  /** Segunda legenda (estudo de idiomas): id da opção ou `off`. */
  second: string;
  secondBusy: boolean;
  secondNote: string;
}

export interface CaptionsActions {
  select(id: string): void;
  search(): void;
  pickFile(file: File): void;
  offset(deltaMs: number | 'reset'): void;
  /** Alinha a legenda em exibição pelos tempos de outra opção do menu. */
  syncWith(id: string): void;
  style(next: CaptionStyle): void;
  /** Liga ou desliga a sincronia pela fala (vale para os próximos vídeos). */
  speech(on: boolean): void;
  /** Escolhe a segunda legenda (`off` tira). */
  second(id: string): void;
}

export interface Captions {
  /** Novo vídeo: esquece a escolha anterior e, se há preferência de idioma, busca e liga essa legenda. */
  load(ctx: CaptionContext | null): void;
  /** Acrescenta faixas que chegaram depois do `load` (ex.: legendas embutidas descobertas pelo plano do arquivo). */
  addTracks(tracks: AddonCaptionTrack[]): void;
  /** Tecla "c". */
  toggle(): void;
  clear(): void;
  view(): CaptionsViewModel;
  /** Último aviso para leitor de tela; `seq` muda a cada aviso, mesmo com texto repetido. */
  announcement(): { text: string; seq: number };
  isOpen(): boolean;
  setOpen(open: boolean): void;
  actions: CaptionsActions;
}
