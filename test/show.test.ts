import { expect, test } from 'vitest';
import { Match } from '../src/sim/match.ts';
import { asks, plan, play, viewer } from '../src/sim/players.ts';
import { FAVOR_TEA, FAVORS_KEPT, HOLIDAY, SYMPATHY } from '../src/sim/tuning.ts';

const fresh = (seed = 3) => {
  const m = new Match({ seed });
  m.show!.footage[0] = m.show!.footage[1] = 1;
  return m;
};
const run = (m: Match, seconds: number) => { for (let i = 0; i < seconds * 60; i++) m.step(); };

test('whoever falls in the frame has the sympathy, most of all when losing', () => {
  const earned = (x: number, line: number) => {
    const m = new Match({ seed: 5 });
    m.border.fill(line);
    m.step();
    const f = m.fighters.find((o) => o.side === 0)!;
    Object.assign(f, { x: x + line, z: m.show!.at.z, balance: -1, state: 'up' });
    const before = [...m.show!.footage];
    m.step();
    return m.show!.footage.map((v, i) => v - before[i]!);
  };
  const [own, other] = earned(0, 0) as [number, number];
  expect(own).toBeCloseTo(SYMPATHY, 3);
  expect(own).toBeGreaterThan(other * 2);
  expect(earned(0, -4)[0]!).toBeGreaterThan(own * 2);
  expect(earned(-9, 0)).toEqual([0, 0]);
});

test('tea is breath for everybody who stands, and costs one favor', () => {
  const m = fresh();
  for (const f of m.fighters) f.stamina = 0.2;
  m.command(0, { squads: [], kind: 'favor', favor: 'tea' });
  m.step();
  expect(m.squads[0][0]!.stamina).toBeCloseTo(0.2 + FAVOR_TEA, 1);
  expect(m.squads[1][0]!.stamina).toBeLessThan(0.25);
  expect(m.show!.footage[0]).toBe(0);
  // There is nothing left for another one.
  m.command(0, { squads: [], kind: 'favor', favor: 'tea' });
  m.step();
  expect(m.show!.used[0].tea).toBe(1);
});

test('a band brings the sulkers back, and only its own', () => {
  const back = (band: boolean) => {
    const m = fresh();
    for (const f of m.fighters) if (f.squad < 2) Object.assign(f, { state: 'sulk', since: 0, until: 9, x: f.x * 1.9 });
    if (band) m.command(0, { squads: [], kind: 'favor', favor: 'band' });
    run(m, 5);
    return ([0, 1] as const).map((s) => m.fighters.filter((f) => f.side === s && f.state === 'up').length);
  };
  const [with0, with1] = back(true) as [number, number];
  const [without0, without1] = back(false) as [number, number];
  expect(with0).toBeGreaterThan(without0 + 8);
  expect(with1).toBe(without1);
});

test('nothing moves on a holiday, not even the clock', () => {
  const m = fresh();
  const a = plan(-9), b = plan(-9);
  while (m.time < 40) { a(m, 0); b(m, 1); m.step(); }
  m.show!.footage[0] = 1;
  m.command(0, { squads: [], kind: 'favor', favor: 'holiday' });
  m.step();
  const left = m.seconds - m.time;
  const border = [...m.border];
  const falls = m.cost[0].falls + m.cost[1].falls;
  while (m.holiday > 0) { a(m, 0); b(m, 1); m.step(); }
  expect(m.seconds - m.time).toBeCloseTo(left, 1);
  expect([...m.border]).toEqual(border);
  // Whoever was rolling already may still take somebody along.
  expect(m.cost[0].falls + m.cost[1].falls - falls).toBeLessThan(6);
  expect(HOLIDAY).toBeGreaterThan(5);
  run(m, 10);
  expect(m.time).toBeGreaterThan(55);
});

test('no holiday saves the last moments', () => {
  const m = fresh();
  m.time = m.seconds - 5;
  expect(m.show!.can(0, 'holiday')).toBe(false);
  expect(m.show!.can(0, 'tea')).toBe(true);
});

test('without a crew there are no favors, and the match is the same one', () => {
  const quiet = play(new Match({ seed: 8, television: false }), plan(), plan());
  const filmed = play(new Match({ seed: 8 }), plan(), plan());
  expect(quiet.show).toBeNull();
  expect(filmed.gained).toBe(quiet.gained);
});

test('a losing side gets more favors than the winner', () => {
  const got = [0, 0];
  for (let seed = 200; seed < 216; seed++) {
    const m = play(new Match({ seed }), viewer(plan()), viewer(plan()));
    const total = ([0, 1] as const).map((s) => Object.values(m.show!.used[s]).reduce((a, b) => a + b, 0));
    expect(Math.max(...m.show!.footage)).toBeLessThanOrEqual(FAVORS_KEPT);
    if (m.winner === null) continue;
    got[0]! += total[m.winner]!;
    got[1]! += total[m.winner === 0 ? 1 : 0]!;
  }
  expect(got[1]).toBeGreaterThan(got[0]!);
});

test('nobody rings without a reason', () => {
  const m = fresh();
  asks(m, 0);
  m.step();
  expect(Object.values(m.show!.used[0])).toEqual([0, 0, 0]);
});
