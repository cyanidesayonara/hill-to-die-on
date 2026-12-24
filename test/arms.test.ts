import { describe, expect, it } from 'vitest';
import { Match, type Arm } from '../src/sim/match.ts';
import { charge } from '../src/sim/players.ts';
import * as T from '../src/sim/tuning.ts';

/** Two squads go for each other on flat ground. Falls of each, on average. */
function meet(a: Arm, b: Arm, n = 10): [number, number] {
  const falls: [number, number] = [0, 0];
  for (let seed = 0; seed < n; seed++) {
    const m = new Match({ seed: 50 + seed, terrain: 'flat', squads: 1, seconds: 40, arms: [[a], [b]] });
    const x = charge();
    const y = charge();
    while (!m.over) { x(m, 0); y(m, 1); m.step(); }
    falls[0] += m.cost[0].falls / n;
    falls[1] += m.cost[1].falls / n;
  }
  return falls;
}

describe('what beats what', () => {
  it.each([
    ['shield', 'pole'], ['pole', 'mallet'], ['mallet', 'shield'],
    ['shield', 'sling'], ['pole', 'sling'], ['mallet', 'sling'],
  ] as const)('%s beats %s once they meet, from either side', (a, b) => {
    const left = meet(a, b);
    const right = meet(b, a);
    expect(left[1]).toBeGreaterThan(left[0] * 1.5);
    expect(right[0]).toBeGreaterThan(right[1] * 1.5);
  });
});

/** A squad standing still with stones coming in. */
function pelt(arm: Arm): number {
  let falls = 0;
  for (let seed = 0; seed < 8; seed++) {
    const m = new Match({ seed, terrain: 'flat', squads: 1, seconds: 40, arms: [['sling'], [arm]] });
    m.command(0, { squads: [0], kind: 'go', x: -1, z: 14, fx: 1, fz: 0 });
    while (!m.over) m.step();
    falls += m.cost[1].falls / 8;
  }
  return falls;
}
it('stones trouble everyone except shields', () => {
  expect(pelt('mallet')).toBeGreaterThan(1);
  expect(pelt('pole')).toBeGreaterThan(1);
  expect(pelt('shield')).toBeLessThan(0.5);
});

it('nobody is thrown across the hill by a blow', () => {
  const m = new Match({ seed: 9 });
  const a = charge();
  const b = charge();
  let blows = 0;
  while (m.time < 60) {
    a(m, 0); b(m, 1); m.step();
    blows += m.events.filter((e) => e.kind === 'blow').length;
    for (const f of m.fighters) if (f.state === 'up') expect(Math.hypot(f.vx, f.vz)).toBeLessThan(T.ROLL_MAX_SPEED + 3);
  }
  expect(blows).toBeGreaterThan(50);
});

it('a squad with nobody left gathers on its own stretch, not where it lost', () => {
  const m = new Match({ seed: 3 });
  const low = m.squads[0][2]!;
  const own = low.z;
  low.z = 2;
  low.mz = 2;
  for (const f of m.fighters) if (f.side === 0 && f.squad === 2) f.state = 'back';
  m.step();
  expect(low.up).toBe(0);
  expect(Math.abs(low.z - own)).toBeLessThan(0.01);
});
