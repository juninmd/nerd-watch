import { type SubtitleSearchResponse, searchSubtitles } from '../api/index.ts';
import { type CaptionStyle, captionPrefs } from './player-captions-prefs.ts';
import { storage } from './playback-service.ts';
import {
  canSearch,
  type AddonCaptionTrack,
  type CaptionContext,
  firstPerLanguage,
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
  DISABLED_TEXT,
  errorText,
  readLocalCaption,
  resultOption,
} from './player-captions-options.ts';
import { createOffsetStore, offsetKey } from './player-captions-offset-store.ts';
import { applyCaptionStyle, createTrackSlot } from './player-captions-track.ts';
import { bumpPlayerUi } from './player-ui-store.ts';
import type { Captions, CaptionsActions, CaptionsViewModel } from './player-captions-types.ts';

/** Legendas do player: liga um `<track>` WebVTT no `<video>`, guarda a escolha, aplica atraso e estilo. Sem DOM de menu. */

export const createCaptions = (opts: { video(): HTMLVideoElement | null }): Captions => {
  const slot = createTrackSlot();
  let ctx: CaptionContext | null = null;
  let addonOptions: CaptionOption[] = [];
  let archive: CaptionOption | null = null;
  let searchOptions: CaptionOption[] = [];
  let local: CaptionOption | null = null;
  let options: CaptionOption[] = [];
  let searchState: 'idle' | 'busy' | 'done' | 'disabled' | 'empty' | 'error' = 'idle';
  let message = '';
  let current: string = OFF;
  let lastChoice: string | null = null;
  let offsetMs = 0;
  /** WebVTT da legenda em exibição, sem o atraso: é com ele que a sincronia automática compara. */
  let currentVtt = '';
  const offsets = createOffsetStore(storage);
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
  const select = async (id: string): Promise<void> => {
    const mine = ++token;
    slot.drop();
    if (id === OFF) {
      current = OFF;
      currentVtt = '';
      message = '';
      busy = false;
      announce('Legendas desligadas');
      paint();
      return;
    }
    const option = options.find((o) => o.id === id);
    const el = video();
    if (!option || !el) return;
    current = OFF;
    currentVtt = '';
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
    if (option.code) captionPrefs.setLanguage(option.code);
    announce(`Legendas: ${option.label}`);
    paint();
  };

  const runSearch = async (): Promise<void> => {
    const forCtx = ctx;
    if (!forCtx || !canSearch(forCtx)) return;
    searchState = 'busy';
    message = '';
    paint();
    let data: SubtitleSearchResponse;
    try {
      data = await searchSubtitles({
        query: forCtx.query,
        tmdbId: forCtx.tmdbId,
        mediaType: forCtx.mediaType,
        season: forCtx.season ?? null,
        episode: forCtx.episode ?? null,
        filename: forCtx.filename,
        videoSize: forCtx.videoSize,
      });
    } catch {
      if (ctx !== forCtx) return;
      searchState = 'error';
      message = 'não foi possível buscar legendas agora';
      rebuild();
      paint();
      return;
    }
    if (ctx !== forCtx) return;
    if (!data.enabled) {
      searchState = 'disabled';
      message = DISABLED_TEXT[data.reason ?? ''] ?? 'Busca de legenda indisponível.';
      searchOptions = [];
    } else if (data.results.length === 0) {
      searchState = 'empty';
      message = 'nenhuma legenda encontrada para este título';
      searchOptions = [];
    } else {
      searchState = 'done';
      searchOptions = firstPerLanguage(data.results).map((r) => resultOption(r, data.imdbId, forCtx));
    }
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
    local = {
      id: LOCAL_OPTION,
      label: file.name.slice(0, 60),
      detail: 'arquivo do seu aparelho',
      code: null,
      load: () => Promise.resolve(read.vtt),
    };
    rebuild();
    await select(LOCAL_OPTION);
  };

  const changeOffset = (delta: number | 'reset'): void => {
    offsetMs = delta === 'reset' ? 0 : nextOffset(offsetMs, delta);
    slot.shift(offsetMs);
    offsets.set(offsetKey(ctx), offsetMs);
    announce(`Sincronia da legenda: ${formatOffset(offsetMs)}`);
    paint();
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
    offsetMs = nextOffset(0, found.offsetMs);
    slot.shift(offsetMs);
    offsets.set(offsetKey(ctx), offsetMs);
    message = '';
    announce(`Legenda alinhada com ${ref.label}: ${formatOffset(offsetMs)}`);
    paint();
  };

  const setStyle = (next: CaptionStyle): void => {
    style = next;
    captionPrefs.setStyle(next);
    applyCaptionStyle(video(), style);
    paint();
  };

  const actions: CaptionsActions = {
    select: (id) => void select(id),
    search: () => void runSearch(),
    pickFile: (file) => void pickFile(file),
    offset: changeOffset,
    syncWith: (id) => void syncWith(id),
    style: setStyle,
  };

  const resetState = (next: CaptionContext | null): void => {
    ctx = next;
    // Faixas do addon vêm prontas no contexto: nenhuma requisição até o usuário escolher uma.
    addonOptions = (next?.addonTracks ?? []).map((track): CaptionOption => ({ id: track.id, label: track.label, detail: track.detail, code: track.lang, load: track.load }));
    archive = next?.archiveId && next.archiveHasSubtitle ? archiveOption(next.archiveId) : null;
    searchOptions = [];
    local = null;
    searchState = 'idle';
    message = '';
    current = OFF;
    lastChoice = null;
    offsetMs = offsets.get(offsetKey(next));
    busy = false;
    rebuild();
  };

  const load = (next: CaptionContext | null): void => {
    token++;
    const mineAtLoad = token;
    slot.drop();
    resetState(next);
    paint();
    const language = captionPrefs.language();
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
    addonOptions = [...addonOptions, ...fresh.map((t): CaptionOption => ({ id: t.id, label: t.label, detail: t.detail, code: t.lang, load: t.load }))];
    rebuild();
    paint();
    // Só liga sozinha se há preferência de idioma e o usuário ainda não escolheu nada.
    const language = captionPrefs.language();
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
      void select(OFF);
      return;
    }
    if (decision.kind === 'select') {
      void select(decision.id);
      return;
    }
    if (canSearch(ctx) && searchState === 'idle') {
      const startedCtx = ctx;
      const startedToken = token;
      void runSearch().then(() => {
        if (ctx !== startedCtx || token !== startedToken) return;
        const next = toggleDecision({ current, last: lastChoice, available: options.map((o) => o.id) });
        if (next.kind === 'select') void select(next.id);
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
