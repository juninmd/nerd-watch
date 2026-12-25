import type { MyTelegramChannelDto } from '../api/telegram.ts';

export type MyChannelKind = MyTelegramChannelDto['kind'];

export interface MyChannelSection {
  kind: MyChannelKind;
  label: string;
  items: MyTelegramChannelDto[];
}

const SECTIONS: ReadonlyArray<{ kind: MyChannelKind; label: string }> = [
  { kind: 'channel', label: 'Canais' },
  { kind: 'group', label: 'Grupos' },
  { kind: 'forum', label: 'Fóruns' },
];

/** Separa a lista em Canais, Grupos e Fóruns (nessa ordem), mantendo a ordem original dentro de cada seção e omitindo as vazias. */
export const groupMyChannels = (channels: readonly MyTelegramChannelDto[]): MyChannelSection[] =>
  SECTIONS.map(({ kind, label }) => ({ kind, label, items: channels.filter((c) => c.kind === kind) })).filter((s) => s.items.length > 0);
