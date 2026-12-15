import { fetchEmbeddedSubtitle, type PlanDto } from '../api/media.ts';
import type { AddonCaptionTrack } from './player-captions-model.ts';

/** Legendas de texto que já vêm dentro do arquivo local (mkv etc.): o servidor converte cada trilha para WebVTT. */

// ffprobe usa ISO 639-2 (3 letras); as preferências e a busca usam BCP 47.
const LANG: Record<string, string> = {
  por: 'pt-BR', eng: 'en', spa: 'es', fre: 'fr', fra: 'fr', ger: 'de', deu: 'de', ita: 'it', jpn: 'ja', kor: 'ko', rus: 'ru',
  chi: 'zh', zho: 'zh', ara: 'ar', hin: 'hi', tur: 'tr', pol: 'pl', dut: 'nl', nld: 'nl', swe: 'sv', dan: 'da', nor: 'no', fin: 'fi', ces: 'cs', cze: 'cs', ell: 'el', gre: 'el', heb: 'he', tha: 'th', vie: 'vi', ukr: 'uk', rum: 'ro', ron: 'ro', hun: 'hu', ind: 'id',
};

const languageName = (code: string): string => {
  try {
    return new Intl.DisplayNames(['pt-BR'], { type: 'language' }).of(LANG[code] ?? code) ?? code;
  } catch {
    return code;
  }
};

export const embeddedCaptionTracks = (channel: string, item: string, plan: Pick<PlanDto, 'subtitleTracks'> | null): AddonCaptionTrack[] =>
  (plan?.subtitleTracks ?? [])
    .filter((t) => t.text)
    .map((t, i) => {
      const code = (t.language ?? '').toLowerCase();
      const known = code !== '' && code !== 'und';
      return {
        id: `embedded:${t.ordinal}`,
        label: known ? languageName(code) : `Trilha ${i + 1}`,
        detail: `embutida no arquivo · ${t.codec}`,
        lang: known ? (LANG[code] ?? code) : null,
        load: () => fetchEmbeddedSubtitle(channel, item, t.ordinal),
      };
    });
