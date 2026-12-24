import { describe, expect, test } from 'bun:test';
import {
  createSleepTimer,
  formatSleepRemaining,
  isSleepTimerMinutes,
  SLEEP_TIMER_MINUTES,
  sleepTimerOptionLabel,
} from '../../src/client/player/sleep-timer.ts';

function fakeClock(start = 1_000_000) {
  let now = start;
  let handleSeq = 0;
  const scheduled = new Map<number, { fn: () => void; at: number }>();
  return {
    now: () => now,
    schedule: (fn: () => void, ms: number) => {
      const handle = ++handleSeq;
      scheduled.set(handle, { fn, at: now + ms });
      return handle;
    },
    cancelSchedule: (handle: number) => {
      scheduled.delete(handle);
    },
    /** Avança o relógio e dispara os timeouts vencidos. */
    advance(ms: number) {
      now += ms;
      for (const [handle, task] of [...scheduled.entries()]) {
        if (task.at <= now) {
          scheduled.delete(handle);
          task.fn();
        }
      }
    },
    /** Avança só o relógio, sem disparar callbacks (simula aba em segundo plano). */
    jump(ms: number) {
      now += ms;
    },
    get pending() {
      return scheduled.size;
    },
    get nowMs() {
      return now;
    },
  };
}

function setup() {
  const clock = fakeClock();
  let expires = 0;
  const changes: number[] = [];
  const timer = createSleepTimer({
    now: clock.now,
    schedule: clock.schedule,
    cancelSchedule: clock.cancelSchedule,
    onExpire: () => {
      expires += 1;
    },
    onChange: () => changes.push(clock.nowMs),
  });
  return { clock, timer, expires: () => expires, changes };
}

describe('temporizador de sono', () => {
  test('opções fixas do menu e rótulos', () => {
    expect([...SLEEP_TIMER_MINUTES]).toEqual([15, 30, 45, 60, 90]);
    expect(sleepTimerOptionLabel(45)).toBe('45 min');
    expect(isSleepTimerMinutes(30)).toBe(true);
    expect(isSleepTimerMinutes(31)).toBe(false);
  });

  test('inicia, mostra o restante descendo e expira uma única vez pausando o alvo', () => {
    const { clock, timer, expires, changes } = setup();
    timer.start(30);
    expect(timer.snapshot()).toEqual({ minutes: 30, endsAt: 1_000_000 + 30 * 60_000 });
    expect(timer.remainingMs()).toBe(30 * 60_000);
    expect(clock.pending).toBe(1);
    expect(changes.length).toBe(1);

    clock.advance(10 * 60_000);
    expect(timer.remainingMs()).toBe(20 * 60_000);
    expect(expires()).toBe(0);

    clock.advance(20 * 60_000);
    expect(expires()).toBe(1);
    expect(timer.snapshot()).toEqual({ minutes: null, endsAt: null });
    expect(timer.remainingMs()).toBeNull();
    expect(clock.pending).toBe(0);
    // O timeout que disparou não revive nem expira de novo.
    clock.advance(60 * 60_000);
    expect(expires()).toBe(1);
    expect(changes.length).toBe(2);
  });

  test('reiniciar troca o prazo e cancela o timeout anterior', () => {
    const { clock, timer, expires } = setup();
    timer.start(15);
    clock.advance(5 * 60_000);
    timer.start(60);
    expect(clock.pending).toBe(1);
    expect(timer.remainingMs()).toBe(60 * 60_000);

    // O prazo antigo (15 min) não pode expirar depois de reiniciar.
    clock.advance(10 * 60_000);
    expect(expires()).toBe(0);
    expect(timer.snapshot().minutes).toBe(60);
    clock.advance(50 * 60_000);
    expect(expires()).toBe(1);
  });

  test('desligar limpa o estado e o agendamento; desligar de novo é inofensivo', () => {
    const { clock, timer, expires, changes } = setup();
    timer.start(15);
    timer.cancel();
    expect(timer.snapshot()).toEqual({ minutes: null, endsAt: null });
    expect(clock.pending).toBe(0);
    const afterCancel = changes.length;
    timer.cancel();
    expect(changes.length).toBe(afterCancel);
    clock.advance(60 * 60_000);
    expect(expires()).toBe(0);
  });

  test('sync expira se a aba atrasou o timeout (relógio passou do prazo)', () => {
    const { clock, timer, expires } = setup();
    timer.start(15);
    clock.jump(15 * 60_000);
    // Ainda há um timeout pendurado no agendador, mas o relógio já venceu: sync fecha agora.
    expect(clock.pending).toBe(1);
    timer.sync();
    expect(expires()).toBe(1);
    expect(timer.snapshot()).toEqual({ minutes: null, endsAt: null });
    expect(clock.pending).toBe(0);
    timer.sync();
    expect(expires()).toBe(1);
  });

  test('timeout disparado antes da hora é reagendado pelo tempo restante', () => {
    let now = 5_000;
    const schedule = { calls: [] as number[], fn: null as (() => void) | null };
    let expires = 0;
    const timer = createSleepTimer({
      now: () => now,
      schedule: (fn, ms) => {
        schedule.fn = fn;
        schedule.calls.push(ms);
        return schedule.calls.length;
      },
      cancelSchedule: () => undefined,
      onExpire: () => {
        expires += 1;
      },
      onChange: () => undefined,
    });
    timer.start(15);
    now += 60_000; // passou só 1 min
    schedule.fn?.();
    expect(expires).toBe(0);
    expect(timer.snapshot().minutes).toBe(15);
    expect(schedule.calls).toEqual([15 * 60_000, 14 * 60_000]);
  });

  test('opção fora da lista é ignorada sem agendar nada', () => {
    const { clock, timer, expires } = setup();
    timer.start(31 as never);
    expect(timer.snapshot()).toEqual({ minutes: null, endsAt: null });
    expect(clock.pending).toBe(0);
    clock.advance(60 * 60_000);
    expect(expires()).toBe(0);
  });

  test('relógio do visor arredonda para cima e nunca fica negativo', () => {
    expect(formatSleepRemaining(30 * 60_000)).toBe('30:00');
    expect(formatSleepRemaining(30 * 60_000 - 1)).toBe('30:00');
    expect(formatSleepRemaining(29 * 60_000 + 59_200)).toBe('30:00');
    expect(formatSleepRemaining(29 * 60_000 + 59_000)).toBe('29:59');
    expect(formatSleepRemaining(90 * 60_000)).toBe('90:00');
    expect(formatSleepRemaining(1_000)).toBe('00:01');
    expect(formatSleepRemaining(0)).toBe('00:00');
    expect(formatSleepRemaining(-5_000)).toBe('00:00');
  });
});
