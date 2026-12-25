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

/** Falls of each side in the first seconds after riders arrive. */
function gallop(into: Arm): { riders: number; them: number } {
  const r = { riders: 0, them: 0 };
  const n = 8;
  for (let seed = 0; seed < n; seed++) {
    const m = new Match({ seed: 900 + seed, terrain: 'flat', squads: 1, seconds: 40, arms: [['pony'], [into]] });
    const x = charge();
    const y = charge();
    let met = Infinity;
    while (!m.over && m.time < met + 4) {
      x(m, 0); y(m, 1); m.step();
      if (met === Infinity && m.squads[0][0]!.contact) met = m.time;
    }
    r.riders += m.cost[0].falls / n;
    r.them += m.cost[1].falls / n;
  }
  return r;
}

describe('riders', () => {
  it.each(['shield', 'mallet', 'sling', 'thrower'] as const)('bowl over: %s', (arm) => {
    const r = gallop(arm);
    expect(r.them).toBeGreaterThan(r.riders + 2);
  });
  it('are stopped by poles', () => {
    const r = gallop('pole');
    expect(r.riders).toBeGreaterThan(r.them + 1);
  });

  /** Seconds to get somewhere 7 meters away. */
  const ride = (arm: Arm, x: number, z: number, toX: number, toZ: number) => {
    const m = new Match({ seed: 3, squads: 1, arms: [[arm], ['none']], squadSize: 1 });
    const f = m.fighters[0]!;
    const s = m.squads[0][0]!;
    f.x = s.x = s.mx = x;
    f.z = s.z = s.mz = z;
    m.command(0, { squads: [0], kind: 'go', x: toX, z: toZ });
    while (Math.hypot(f.x - toX, f.z - toZ) > 1.5 && m.time < 60) m.step();
    return m.time;
  };
  it('are twice as fast along a ledge and slower up the rock', () => {
    expect(ride('pony', -13, 10.5, -4, 10.5)).toBeLessThan(ride('none', -13, 10.5, -4, 10.5) * 0.7);
    expect(ride('pony', -14, 10.5, -14, 17.5)).toBeGreaterThan(ride('none', -14, 10.5, -14, 17.5));
  });
});

describe('the thrower', () => {
  /** A crew against a squad on foot that does what it is told. */
  const range = (order: 'hold' | 'brace', dodge = false) => {
    let down = 0;
    let hit = 0;
    for (let seed = 0; seed < 8; seed++) {
      const m = new Match({ seed, terrain: 'flat', squads: 1, seconds: 60, arms: [['thrower'], ['shield']] });
      m.command(1, { squads: [0], kind: order });
      let z = m.squads[1][0]!.mz;
      while (!m.over) {
        m.step();
        for (const e of m.events) {
          if (e.kind === 'crash') hit += e.hit / 8;
          // Two and a half meters to the side the moment it leaves the ground.
          if (e.kind === 'lob' && dodge) { z += z > 14 ? -4 : 4; m.command(1, { squads: [0], kind: 'go', x: m.squads[1][0]!.mx, z, fx: -1, fz: 0 }); }
        }
      }
      down += m.cost[1].falls / 8;
    }
    return { down, hit };
  };
  it('is worst for whoever has dug in', () => {
    const dug = range('brace');
    expect(dug.down).toBeGreaterThan(2);
    expect(dug.down).toBeGreaterThan(range('hold').down * 1.3);
  });
  it('misses whoever steps aside', () => {
    expect(range('hold', true).hit).toBeLessThan(range('hold').hit * 0.35);
  });
  it('is no use with opponents close by', () => {
    const m = new Match({ seed: 1, terrain: 'flat', squads: 1, seconds: 30, arms: [['thrower'], ['shield']] });
    const s = m.squads[0][0]!;
    let lobs = 0;
    while (!m.over) {
      m.command(1, { squads: [0], kind: 'go', x: s.mx + 2.5, z: s.mz });
      m.step();
      const o = m.squads[1][0]!;
      if (Math.hypot(o.mx - s.machine!.x, o.mz - s.machine!.z) < T.SACK_CROWDED) lobs += m.events.filter((e) => e.kind === 'lob').length;
    }
    expect(lobs).toBe(0);
  });
});

it('walking past people hardly moves the border, pushing them does', () => {
  const gain = (order: 'go' | 'push') => {
    let sum = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const m = new Match({ seed, terrain: 'flat', squads: 1, seconds: 45 });
      const them = m.squads[1][0]!;
      m.command(1, { squads: [0], kind: 'hold' });
      while (!m.over) {
        if (Math.round(m.time * 60) % 60 === 0) {
          m.command(0, order === 'go' ? { squads: [0], kind: 'go', x: them.mx + 3, z: them.mz } : { squads: [0], kind: 'push' });
        }
        m.step();
      }
      sum += m.gained;
    }
    return sum / 8;
  };
  // Half of it, before the posts knew the difference.
  expect(gain('push')).toBeGreaterThan(3);
  expect(gain('go')).toBeLessThan(gain('push') / 3);
});
