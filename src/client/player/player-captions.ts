import { type CaptionStyle, captionPrefs } from './player-captions-prefs.ts';
import { storage } from './playback-service.ts';
import {
  canSearch,
  type AddonCaptionTrack,
  type CaptionContext,
  LOCAL_OPTION,
  OFF,
  preferredOption,
  toggleDecision,
} from './player-captions-model.ts';
import { cueStarts, estimateOffset } from '../../shared/subtitles/sync.ts';
import { formatOffset, nextOffset } from './player-captions-offset.ts';
import {
  archiveOption,
  type CaptionOption,
  errorText,
  localOption,
  readLocalCaption,
  trackOption,
} from './player-captions-options.ts';
import { createOffsetStore, offsetKey } from './player-captions-offset-store.ts';
import { autoLanguageFor, createTitleCaptionStore, titleCaptionKey } from './player-captions-title-store.ts';
import { type SearchState, searchCaptionOptions } from './player-captions-search.ts';
import { createSecondCaption } from './player-captions-second.ts';
import { applyCaptionStyle, createTrackSlot } from './player-captions-track.ts';
import { cueSpans } from './speech-align.ts';
import { createSpeechListener } from './speech-listener.ts';
import { createSpeechSync, speechStatusText } from './speech-sync.ts';
import { bumpPlayerUi } from './player-ui-store.ts';
import type { Captions, CaptionsActions, CaptionsViewModel } from './player-captions-types.ts';

/** Legendas do player: liga um `<track>` WebVTT no `<video>`, guarda a escolha, aplica atraso e estilo. Sem DOM de menu. */

/** Idioma do aparelho (`navigator` não existe nos testes nem no servidor). */
const deviceLanguage = (): string | null => (typeof navigator === 'undefined' ? null : navigator.language);

export const createCaptions = (opts: { video(): HTMLVideoElement | null }): Captions => {
  const slot = createTrackSlot();
  let ctx: CaptionContext | null = null;
  let addonOptions: CaptionOption[] = [];
  let archive: CaptionOption | null = null;
  let searchOptions: CaptionOption[] = [];
  let local: CaptionOption | null = null;
  let options: CaptionOption[] = [];
  let searchState: SearchState = 'idle';
  let message = '';
  let current: string = OFF;
  let lastChoice: string | null = null;
  let offsetMs = 0;
  /** WebVTT da legenda em exibição, sem o atraso: é com ele que a sincronia automática compara. */
  let currentVtt = '';
  const offsets = createOffsetStore(storage);
  const byTitle = createTitleCaptionStore(storage);
  /** Idioma para ligar sozinha neste vídeo: o escolhido para o título vence a preferência geral. */
  const autoLanguage = (): string | null => autoLanguageFor(byTitle.get(titleCaptionKey(ctx)), () => captionPrefs.autoLanguage(deviceLanguage()));
  let busy = false;
  let token = 0;
  let style: CaptionStyle = captionPrefs.style();

  const video = (): HTMLVideoElement | null => opts.video();
  let vm: CaptionsViewModel | null = null;
  let live = { text: '', seq: 0 };
  let open = false;
  const announce = (text: string): void => {
    live = { text, seq: live.seq + 1 };
    bumpPlayerUi();
  };

  const second = createSecondCaption({ video, onChange: () => paint() });

  /** Novo atraso: move as duas legendas e fica lembrado para o título. */
  const setOffset = (ms: number, text: string): void => {
    offsetMs = ms;
    slot.shift(offsetMs);
    second.shift(offsetMs);
    offsets.set(offsetKey(ctx), offsetMs);
    announce(text);
    paint();
  };
  // Deslocamento achado pela fala vale como se a pessoa tivesse acertado o atraso.
  const speech = createSpeechSync({
    source: createSpeechListener(video),
    onSync: (found) => setOffset(nextOffset(0, found), found === 0 ? 'A legenda já estava no tempo das falas' : `Legenda sincronizada pelas falas: ${formatOffset(found)}`),
    onChange: () => paint(),
  });

  const rebuild = (): void => {
    options = [...addonOptions, archive, ...searchOptions, local].filter((o): o is CaptionOption => o !== null);
  };

  const paint = (): void => {
    vm = {
      current,
      currentLabel: options.find((o) => o.id === current)?.label ?? 'desligadas',
      options: options.map(({ id, label, detail }) => ({ id, label, detail })),
      canSearch: canSearch(ctx),
      searchBusy: searchState === 'busy' || busy,
      message: busy ? 'Carregando legenda…' : message,
      offsetMs,
      style,
      speechOn: speech.status().kind !== 'off',
      speechText: speechStatusText(speech.status(), formatOffset),
      second: second.current(),
      secondBusy: second.busy(),
      secondNote: second.note(),
    };
    bumpPlayerUi();
  };

  const fail = (text: string): void => {
    busy = false;
    message = text;
    announce(text);
    paint();
  };

  /**
   * Escolha nova: a legenda anterior sai já, então o menu nunca mostra uma e toca outra. Se a carga atrasar,
   * a versão mais recente da escolha é a que fica (o token descarta as antigas).
   */
  const select = async (id: string, byUser = false): Promise<void> => {
    const mine = ++token;
    slot.drop();
    if (id === OFF) {
      current = OFF;
      currentVtt = '';
      message = '';
      busy = false;
      speech.setCues(null);
      second.hide();
      // Desligar pelo menu ou pela tecla vale para os próximos vídeos: a legenda não volta sozinha.
      if (byUser) {
        captionPrefs.setAutoOff(true);
        byTitle.set(titleCaptionKey(ctx), 'off');
      }
      announce('Legendas desligadas');
      paint();
      return;
    }
    const option = options.find((o) => o.id === id);
    const el = video();
    if (!option || !el) return;
    current = OFF;
    currentVtt = '';
    second.hide();
    busy = true;
    message = '';
    announce(`Carregando legenda: ${option.label}`);
    paint();
    let vtt: string;
    try {
      vtt = await option.load();
    } catch (err) {
      if (mine === token) fail(errorText(err));
      return;
    }
    if (mine !== token) return;
    const track = await slot.attach(el, vtt, option.label, option.code, offsetMs);
    // Outra escolha começou enquanto esta montava: a faixa que sobrou aqui não pode ficar tocando.
    if (mine !== token) {
      if (track) slot.dropIf(track);
      return;
    }
    if (!track) return fail('não foi possível usar esta legenda');
    busy = false;
    current = id;
    currentVtt = vtt;
    lastChoice = id;
    // Só a escolha da pessoa vira preferência: uma escolha automática por aproximação (pt no lugar de pt-BR) não pode
    // trocar o idioma guardado.
    if (byUser) {
      if (option.code) {
        captionPrefs.setLanguage(option.code);
        byTitle.set(titleCaptionKey(ctx), option.code);
      }
      captionPrefs.setAutoOff(false);
    }
    speech.setCues(cueSpans(vtt));
    announce(`Legendas: ${option.label}`);
    paint();
    second.follow(primary());
  };

  /** A legenda principal agora, para a segunda se alinhar a ela. */
  const primary = () => ({ options, current, vtt: currentVtt, offsetMs, language: captionPrefs.secondLanguage() });

  const runSearch = async (): Promise<void> => {
    const forCtx = ctx;
    if (!forCtx || !canSearch(forCtx)) return;
    searchState = 'busy';
    message = '';
    paint();
    const outcome = await searchCaptionOptions(forCtx);
    // O vídeo trocou durante a busca: o resultado é de outro título.
    if (ctx !== forCtx) return;
    searchState = outcome.state;
    message = outcome.message;
    searchOptions = outcome.options;
    rebuild();
    paint();
  };

  const pickFile = async (file: File): Promise<void> => {
    const startedFor = ctx;
    const startedToken = token;
    const read = await readLocalCaption(file);
    if (!read.ok) return fail(read.message);
    // O vídeo pode ter trocado durante a leitura: esse arquivo não é da legenda do vídeo novo.
    if (ctx !== startedFor || token !== startedToken) return;
    local = localOption(LOCAL_OPTION, file.name, read.vtt);
    rebuild();
    await select(LOCAL_OPTION, true);
  };

  const changeOffset = (delta: number | 'reset'): void => {
    speech.userAdjusted();
    const next = delta === 'reset' ? 0 : nextOffset(offsetMs, delta);
    setOffset(next, `Sincronia da legenda: ${formatOffset(next)}`);
  };

  /** Alinha a legenda em exibição pelos tempos de outra (a de referência já está em sincronia com o vídeo). */
  const syncWith = async (refId: string): Promise<void> => {
    const ref = options.find((o) => o.id === refId);
    const mine = token;
    if (!ref || current === OFF || refId === current || !currentVtt) return;
    announce(`Alinhando com: ${ref.label}`);
    let refVtt: string;
    try {
      refVtt = await ref.load();
    } catch (err) {
      if (mine === token) fail(errorText(err));
      return;
    }
    if (mine !== token) return;
    const found = estimateOffset(cueStarts(refVtt), cueStarts(currentVtt));
    if (!found) {
      message = 'não deu para alinhar: as duas legendas não coincidem o bastante';
      announce(message);
      paint();
      return;
    }
    message = '';
    speech.userAdjusted();
    const next = nextOffset(0, found.offsetMs);
    setOffset(next, `Legenda alinhada com ${ref.label}: ${formatOffset(next)}`);
  };

  const setStyle = (next: CaptionStyle): void => {
    style = next;
    captionPrefs.setStyle(next);
    applyCaptionStyle(video(), style);
    paint();
  };

  const actions: CaptionsActions = {
    select: (id) => void select(id, true),
    speech: (on) => {
      captionPrefs.setSpeechSync(on);
      speech.setEnabled(on);
    },
    second: (id) => {
      captionPrefs.setSecondLanguage(options.find((o) => o.id === id)?.code ?? null);
      second.choose(id, primary());
    },
    search: () => void runSearch(),
    pickFile: (file) => void pickFile(file),
    offset: changeOffset,
    syncWith: (id) => void syncWith(id),
    style: setStyle,
  };

  const resetState = (next: CaptionContext | null): void => {
    ctx = next;
    // Faixas do addon vêm prontas no contexto: nenhuma requisição até o usuário escolher uma.
    addonOptions = (next?.addonTracks ?? []).map(trackOption);
    archive = next?.archiveId && next.archiveHasSubtitle ? archiveOption(next.archiveId) : null;
    searchOptions = [];
    local = null;
    searchState = 'idle';
    message = '';
    current = OFF;
    lastChoice = null;
    offsetMs = offsets.get(offsetKey(next));
    busy = false;
    // Atraso já guardado para o título (à mão ou pelas falas, numa sessão anterior) vale; a fala não passa por cima.
    speech.reset(offsetMs !== 0);
    second.reset();
    rebuild();
  };

  const load = (next: CaptionContext | null): void => {
    token++;
    const mineAtLoad = token;
    slot.drop();
    resetState(next);
    paint();
    const language = autoLanguage();
    if (next && canSearch(next) && language) {
      void runSearch().then(() => {
        // Se o usuário escolheu outra coisa, ou o vídeo mudou, a preferência não passa por cima.
        if (ctx !== next || token !== mineAtLoad) return;
        const id = preferredOption(options, language);
        if (id) void select(id);
      });
      return;
    }
    // Stream de addon que já traz legendas próprias: a preferência vale mesmo sem busca por título.
    if (next?.addonTracks?.length && language) {
      const id = preferredOption(options, language);
      if (id) void select(id);
    }
  };

  const addTracks = (tracks: AddonCaptionTrack[]): void => {
    const fresh = tracks.filter((t) => !addonOptions.some((o) => o.id === t.id));
    if (fresh.length === 0) return;
    addonOptions = [...addonOptions, ...fresh.map(trackOption)];
    rebuild();
    paint();
    // Só liga sozinha se há preferência de idioma e o usuário ainda não escolheu nada.
    const language = autoLanguage();
    const id = language && current === OFF && lastChoice === null && !busy ? preferredOption(fresh.map((t) => ({ id: t.id, code: t.lang })), language) : null;
    if (id) void select(id);
  };

  const toggle = (): void => {
    if (searchState === 'busy') {
      announce('Buscando legendas, aguarde.');
      return;
    }
    const decision = toggleDecision({ current, last: lastChoice, available: options.map((o) => o.id) });
    if (decision.kind === 'off') {
      void select(OFF, true);
      return;
    }
    if (decision.kind === 'select') {
      void select(decision.id, true);
      return;
    }
    if (canSearch(ctx) && searchState === 'idle') {
      const startedCtx = ctx;
      const startedToken = token;
      void runSearch().then(() => {
        if (ctx !== startedCtx || token !== startedToken) return;
        const next = toggleDecision({ current, last: lastChoice, available: options.map((o) => o.id) });
        if (next.kind === 'select') void select(next.id, true);
        else announce('Nenhuma legenda encontrada para este título.');
      });
      return;
    }
    announce(
      canSearch(ctx)
        ? 'Nenhuma legenda disponível. Abra o menu de legendas.'
        : 'Nenhuma legenda carregada. Abra o menu de legendas para escolher um arquivo.',
    );
  };

  const clear = (): void => {
    token++;
    slot.drop();
    resetState(null);
    open = false;
    paint();
  };

  speech.setEnabled(captionPrefs.speechSync());
  applyCaptionStyle(video(), style);
  paint();
  return {
    load,
    addTracks,
    toggle,
    clear,
    view: () => vm as CaptionsViewModel,
    announcement: () => live,
    isOpen: () => open,
    setOpen: (next) => {
      open = next;
      bumpPlayerUi();
    },
    actions,
  };
};
