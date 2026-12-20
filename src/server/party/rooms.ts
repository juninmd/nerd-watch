import { randomBytes } from 'node:crypto';
import { isShareableApiPath } from '../../shared/party-media.ts';
import { safeEqual } from '../http/access.ts';

/**
 * Assistir junto: salas em memória, sem banco e sem serviço externo. Quem cria a sala (com acesso ao app) gera um
 * convite com segredo; quem entra pelo convite vê só aquele vídeo, o estado de reprodução e o chat da sala, nunca
 * a biblioteca. Reiniciar o servidor encerra todas as salas.
 *
 * Tudo aqui é puro e com relógio e sorteio injetáveis, para os testes não dependerem de tempo real.
 */

export const MAX_ROOMS = 3;
export const MAX_MEMBERS = 8;
export const NAME_MAX = 30;
export const MESSAGE_MAX = 500;
export const HISTORY_MAX = 200;
/**
 * Sem sinal (poll) por este tempo, a pessoa sai da sala. Aba em segundo plano e celular com a tela apagada param o
 * polling por minutos: o prazo é largo para um intervalo não derrubar ninguém, e mais largo ainda para o anfitrião,
 * porque ele sumir encerra a sala de todos.
 */
export const MEMBER_TIMEOUT_MS = 2 * 60_000;
export const HOST_TIMEOUT_MS = 10 * 60_000;
/** Sala sem ninguém conectado por este tempo some; e nenhuma vive mais que `ROOM_MAX_AGE_MS`. */
export const ROOM_IDLE_MS = 30 * 60_000;
export const ROOM_MAX_AGE_MS = 8 * 60 * 60_000;
/** Uma mensagem a cada 400 ms por pessoa: chat de verdade passa, script enchendo a sala não. */
export const CHAT_MIN_GAP_MS = 400;
/**
 * Convites errados por sala, por minuto, antes de recusar com 429. O segredo tem 256 bits, então isto só corta
 * barulho; convite certo entra sempre, para ninguém trancar a sala dos amigos mandando lixo.
 */
export const MAX_BAD_JOINS = 20;
export const BAD_JOIN_WINDOW_MS = 60_000;
/** Mudanças de play/pausa/pulo por pessoa: o cliente agrupa em 200 ms, então isto só barra script. */
export const STATE_MIN_GAP_MS = 150;

export interface PartyMedia {
  /** Caminho do mesmo servidor (`/api/...`) ou endereço https de outro site, como o player do anfitrião usa. */
  src: string;
  title: string;
}

export interface PartyState {
  playing: boolean;
  /** Segundos no instante `at`. */
  position: number;
  rate: number;
  /** Relógio do servidor (ms) em que `position` valia. */
  at: number;
  version: number;
  /** Nome de quem mudou por último. */
  by: string;
}

export interface ChatMessage {
  id: number;
  from: string;
  text: string;
  at: number;
  /** Aviso da sala ("Ana entrou"), não fala de ninguém. */
  system: boolean;
}

interface Member {
  key: string;
  name: string;
  host: boolean;
  seen: number;
  lastChat: number;
  lastState: number;
}

export interface Room {
  id: string;
  secret: string;
  media: PartyMedia;
  state: PartyState;
  messages: ChatMessage[];
  nextMessageId: number;
  members: Map<string, Member>;
  createdAt: number;
  touchedAt: number;
  badJoins: number[];
}

export class PartyError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409 | 410 | 429,
  ) {
    super(message);
  }
}

export interface RoomsOptions {
  now?: () => number;
  random?: (bytes: number) => string;
}

export interface Snapshot {
  now: number;
  media: PartyMedia;
  state: PartyState;
  messages: ChatMessage[];
  members: Array<{ name: string; host: boolean; you: boolean }>;
}

/** Nome visível: 1 a 30 caracteres, sem controle. */
export const parseName = (raw: unknown): string => {
  const name = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
  // biome-ignore lint/suspicious/noControlCharactersInRegex: recusar caracteres de controle é o objetivo
  if (!name || name.length > NAME_MAX || /[\u0000-\u001f\u007f]/.test(name)) throw new PartyError(`nome precisa ter de 1 a ${NAME_MAX} caracteres`, 400);
  return name;
};

/**
 * Só dá para assistir junto o que o convidado consegue abrir: um caminho `/api/...` deste servidor (sem `..`) ou um
 * https de outro site. Arquivo aberto só no aparelho (`blob:`), `data:` e http em claro ficam de fora.
 */
export const parseMedia = (raw: unknown): PartyMedia => {
  const m = (raw ?? {}) as { src?: unknown; title?: unknown };
  const src = typeof m.src === 'string' ? m.src.trim() : '';
  const title = typeof m.title === 'string' ? m.title.trim().slice(0, 200) : '';
  if (!title) throw new PartyError('título do vídeo ausente', 400);
  if (src.length === 0 || src.length > 2048) throw new PartyError('endereço do vídeo inválido', 400);
  if (src.startsWith('/')) {
    if (!isShareableApiPath(src)) throw new PartyError('este tipo de vídeo não pode ser compartilhado', 400);
    return { src, title };
  }
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    throw new PartyError('endereço do vídeo inválido', 400);
  }
  if (url.protocol !== 'https:') throw new PartyError('este vídeo só existe neste aparelho e não pode ser compartilhado', 400);
  return { src: url.href, title };
};

export const parseText = (raw: unknown): string => {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text || text.length > MESSAGE_MAX) throw new PartyError(`mensagem precisa ter de 1 a ${MESSAGE_MAX} caracteres`, 400);
  return text;
};

const finite = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null;

export const parseStateInput = (raw: unknown): Pick<PartyState, 'playing' | 'position' | 'rate'> => {
  const s = (raw ?? {}) as { playing?: unknown; position?: unknown; rate?: unknown };
  const position = finite(s.position, 0, 7 * 24 * 3600);
  const rate = s.rate === undefined ? 1 : finite(s.rate, 0.25, 4);
  if (typeof s.playing !== 'boolean' || position === null || rate === null) throw new PartyError('estado de reprodução inválido', 400);
  return { playing: s.playing, position, rate };
};

/** Onde o vídeo deveria estar em `now`, pelo último estado combinado. */
export const expectedPosition = (state: PartyState, now: number): number =>
  state.playing ? state.position + ((now - state.at) / 1000) * state.rate : state.position;

export const createRooms = (opts: RoomsOptions = {}) => {
  const now = opts.now ?? Date.now;
  const random = opts.random ?? ((bytes: number) => randomBytes(bytes).toString('base64url'));
  const rooms = new Map<string, Room>();

  const system = (room: Room, text: string): void => {
    room.messages.push({ id: room.nextMessageId++, from: '', text, at: now(), system: true });
    if (room.messages.length > HISTORY_MAX) room.messages.splice(0, room.messages.length - HISTORY_MAX);
  };

  /** Tira quem sumiu e apaga sala parada ou velha. Roda em toda chamada: sem timer, nada vaza. */
  const sweep = (): void => {
    const t = now();
    for (const [id, room] of rooms) {
      if (t - room.touchedAt > ROOM_IDLE_MS || t - room.createdAt > ROOM_MAX_AGE_MS) {
        rooms.delete(id);
        continue;
      }
      // Anfitrião sem sinal encerra a sala: o vídeo e o convite são dele.
      const host = [...room.members.values()].find((m) => m.host);
      if (!host || t - host.seen > HOST_TIMEOUT_MS) {
        rooms.delete(id);
        continue;
      }
      for (const [key, m] of room.members) {
        if (!m.host && t - m.seen > MEMBER_TIMEOUT_MS) {
          room.members.delete(key);
          system(room, `${m.name} saiu`);
        }
      }
    }
  };

  const get = (id: string): Room => {
    sweep();
    const room = rooms.get(id);
    if (!room) throw new PartyError('esta sessão terminou', 410);
    return room;
  };

  const memberOf = (room: Room, key: string | undefined): Member => {
    if (key) {
      for (const m of room.members.values()) if (safeEqual(m.key, key)) return m;
    }
    throw new PartyError('você não está nesta sessão', 403);
  };

  const addMember = (room: Room, name: string, host: boolean): Member => {
    if (room.members.size >= MAX_MEMBERS) throw new PartyError(`a sessão já tem ${MAX_MEMBERS} pessoas`, 409);
    const t = now();
    const taken = [...room.members.values()].some((o) => o.name.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'));
    if (taken) throw new PartyError('já tem alguém com esse nome na sessão; escolha outro', 409);
    const m: Member = { key: random(32), name, host, seen: t, lastChat: 0, lastState: 0 };
    room.members.set(m.key, m);
    room.touchedAt = t;
    system(room, host ? `${name} abriu a sessão` : `${name} entrou`);
    return m;
  };

  return {
    create(media: PartyMedia, hostName: string, start: { position: number; playing: boolean }) {
      sweep();
      if (rooms.size >= MAX_ROOMS) throw new PartyError(`já há ${MAX_ROOMS} sessões abertas; encerre uma antes`, 409);
      const t = now();
      const room: Room = {
        id: random(9),
        secret: random(32),
        media,
        state: { playing: start.playing, position: start.position, rate: 1, at: t, version: 1, by: hostName },
        messages: [],
        nextMessageId: 1,
        members: new Map(),
        createdAt: t,
        touchedAt: t,
        badJoins: [],
      };
      rooms.set(room.id, room);
      const host = addMember(room, hostName, true);
      return { id: room.id, secret: room.secret, memberKey: host.key };
    },

    join(id: string, secret: unknown, name: string) {
      const room = get(id);
      if (typeof secret !== 'string' || !safeEqual(secret, room.secret)) {
        const t = now();
        room.badJoins = room.badJoins.filter((at) => t - at < BAD_JOIN_WINDOW_MS);
        if (room.badJoins.length >= MAX_BAD_JOINS) throw new PartyError('muitas tentativas com convite errado; espere um minuto', 429);
        room.badJoins.push(t);
        throw new PartyError('convite inválido', 403);
      }
      return { memberKey: addMember(room, name, false).key };
    },

    /** O `<video>` do convidado não manda cabeçalho: o guard confere o cookie com esta função. */
    isMember(id: string, key: string | undefined): boolean {
      try {
        memberOf(get(id), key);
        return true;
      } catch {
        return false;
      }
    },

    mediaOf(id: string): PartyMedia | null {
      sweep();
      return rooms.get(id)?.media ?? null;
    },

    snapshot(id: string, key: string | undefined, since: number): Snapshot {
      const room = get(id);
      const me = memberOf(room, key);
      me.seen = now();
      room.touchedAt = me.seen;
      return {
        now: now(),
        media: room.media,
        state: room.state,
        messages: room.messages.filter((m) => m.id > since),
        members: [...room.members.values()].map((m) => ({ name: m.name, host: m.host, you: m === me })),
      };
    },

    setState(id: string, key: string | undefined, input: Pick<PartyState, 'playing' | 'position' | 'rate'>): PartyState {
      const room = get(id);
      const me = memberOf(room, key);
      const t = now();
      if (t - me.lastState < STATE_MIN_GAP_MS) throw new PartyError('devagar: espere um instante', 429);
      me.lastState = t;
      const was = room.state;
      room.state = { ...input, at: t, version: was.version + 1, by: me.name };
      room.touchedAt = t;
      me.seen = t;
      if (was.playing !== input.playing) system(room, input.playing ? `${me.name} deu play` : `${me.name} pausou`);
      else if (Math.abs(expectedPosition(was, t) - input.position) > 2) {
        // Arrastar a barra gera vários pulos seguidos: um aviso só, para o chat não sumir debaixo deles.
        const last = room.messages[room.messages.length - 1];
        const text = `${me.name} pulou o vídeo`;
        if (!(last?.system && last.text === text && t - last.at < 10_000)) system(room, text);
      }
      return room.state;
    },

    say(id: string, key: string | undefined, text: string): ChatMessage {
      const room = get(id);
      const me = memberOf(room, key);
      const t = now();
      if (t - me.lastChat < CHAT_MIN_GAP_MS) throw new PartyError('devagar: espere um instante para mandar outra', 429);
      me.lastChat = t;
      me.seen = t;
      room.touchedAt = t;
      const msg: ChatMessage = { id: room.nextMessageId++, from: me.name, text, at: t, system: false };
      room.messages.push(msg);
      if (room.messages.length > HISTORY_MAX) room.messages.splice(0, room.messages.length - HISTORY_MAX);
      return msg;
    },

    /** Convidado sai; anfitrião saindo encerra a sala para todos. */
    leave(id: string, key: string | undefined): void {
      const room = get(id);
      const me = memberOf(room, key);
      if (me.host) {
        rooms.delete(id);
        return;
      }
      room.members.delete(me.key);
      system(room, `${me.name} saiu`);
    },

    /** Só para testes. */
    size: (): number => rooms.size,
  };
};

export type Rooms = ReturnType<typeof createRooms>;
