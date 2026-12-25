import { isTelegramMode } from '../connections/source-modes.ts';
import type { TelegramChannelDto } from '../api/telegram.ts';

export type ChannelSectionKey = 'channel' | 'group' | 'forum' | 'source';

export interface ChannelSection {
  key: ChannelSectionKey;
  label: string;
  items: TelegramChannelDto[];
}

const SECTIONS: ReadonlyArray<{ key: ChannelSectionKey; label: string }> = [
  { key: 'channel', label: 'Canais' },
  { key: 'group', label: 'Grupos' },
  { key: 'forum', label: 'Fóruns' },
  { key: 'source', label: 'Pastas e outras fontes' },
];

/** Pastas e fontes de arquivo não são do Telegram; canal sem tipo descoberto cai em "Canais" até o Telegram dizer. */
const sectionOf = (ch: TelegramChannelDto): ChannelSectionKey => (isTelegramMode(ch.mode) ? (ch.kind ?? 'channel') : 'source');

/** Divide a lista em seções (canais, grupos, fóruns, fontes) mantendo a ordem original; seções vazias somem. */
export const groupChannelList = (list: readonly TelegramChannelDto[]): ChannelSection[] =>
  SECTIONS.map(({ key, label }) => ({ key, label, items: list.filter((ch) => sectionOf(ch) === key) })).filter((s) => s.items.length > 0);
