/** Teclas do controle remoto. Pura: traduz o evento do teclado para o que a TV quis dizer. */

export type TvKey =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'ok'
  | 'back'
  | 'playPause'
  | 'play'
  | 'pause'
  | 'stop'
  | 'rewind'
  | 'forward'
  | 'next'
  | 'prev';

const BY_NAME: Readonly<Record<string, TvKey>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Enter: 'ok',
  GoBack: 'back',
  BrowserBack: 'back',
  XF86Back: 'back',
  MediaPlayPause: 'playPause',
  MediaPlay: 'play',
  MediaPause: 'pause',
  MediaStop: 'stop',
  MediaRewind: 'rewind',
  MediaFastForward: 'forward',
  MediaTrackNext: 'next',
  MediaTrackPrevious: 'prev',
};

/** Samsung (Tizen) e LG (webOS) mandam várias teclas sem `key` com nome: só o número as identifica. */
const BY_CODE: Readonly<Record<number, TvKey>> = {
  10009: 'back',
  461: 'back',
  10252: 'playPause',
  415: 'play',
  19: 'pause',
  413: 'stop',
  412: 'rewind',
  417: 'forward',
  10233: 'next',
  10232: 'prev',
};

export interface TvKeyInput {
  key: string;
  keyCode: number;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

/** `null` = não é tecla de controle remoto (ou é atalho de teclado com modificador). */
export const tvKeyOf = (e: TvKeyInput): TvKey | null => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return null;
  return BY_NAME[e.key] ?? BY_CODE[e.keyCode] ?? null;
};

/** Nomes que o app da Samsung precisa registrar; setas, OK e Voltar chegam sem registro. */
export const TIZEN_MEDIA_KEYS: readonly string[] = [
  'MediaPlayPause',
  'MediaPlay',
  'MediaPause',
  'MediaStop',
  'MediaRewind',
  'MediaFastForward',
  'MediaTrackNext',
  'MediaTrackPrevious',
];

/** Segurar ← ou → acelera: 10 s por toque, 30 s depois de quase um segundo com a tecla presa. */
export const seekStep = (repeats: number): number => (repeats > 8 ? 30 : 10);
