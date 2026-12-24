import { describe, expect, it } from 'vitest';
import { Match } from '../src/sim/match.ts';
import { opponent } from '../src/sim/opponent.ts';
import { charge, idle, plan, play } from '../src/sim/players.ts';
import { makeTerrain } from '../src/sim/terrain.ts';
import * as T from '../src/sim/tuning.ts';

describe('the hill', () => {
  it('has the slope the height says it has', () => {
    const t = makeTerrain('hill');
    for (let x = -19; x <= 19; x += 1.7) {
      for (let z = 0.5; z <= 27.5; z += 1.3) {
        const [gx, gz] = t.grade(x, z);
        const e = 1e-4;
        expect(gx).toBeCloseTo((t.height(x + e, z) - t.height(x - e, z)) / (2 * e), 3);
        expect(gz).toBeCloseTo((t.height(x, z + e) - t.height(x, z - e)) / (2 * e), 3);
      }
    }
  });

  it('gives neither country the better half', () => {
    const t = makeTerrain('hill');
    for (let x = 0; x <= 20; x += 0.9) for (let z = 0; z <= 28; z += 1.1) expect(t.height(x, z)).toBe(t.height(-x, z));
  });
});

describe('a match', () => {
  it('plays out the same from the same seed', () => {
    const run = () => {
      const m = play(new Match({ seed: 42, seconds: 60 }), plan(), opponent(42));
      return [m.gained, ...m.fighters.flatMap((f) => [f.x, f.z, f.stamina])];
    };
    expect(run()).toEqual(run());
  });

  it('is a different match from another seed', () => {
    const run = (seed: number) => play(new Match({ seed, seconds: 60 }), charge(), charge()).gained;
    expect(run(1)).not.toBe(run(2));
  });

  // Every fighter is watched on every step, whoever is playing.
  for (const [name, left, right] of [
    ['charge v charge', charge, charge],
    ['plan v computer', plan, () => opponent(5)],
    ['idle v computer', idle, () => opponent(6)],
  ] as const) {
    it(`ends on time with everybody on the hill and nobody stuck: ${name}`, () => {
      for (const seed of [3, 4]) {
        const m = new Match({ seed });
        const a = left();
        const b = right();
        let steps = 0;
        while (!m.over) {
          a(m, 0);
          b(m, 1);
          m.step();
          expect(++steps).toBeLessThanOrEqual(T.MATCH_SECONDS / T.STEP + 2);
          for (const f of m.fighters) {
            const fine = Number.isFinite(f.x + f.z + f.vx + f.vz)
              && Math.abs(f.x) <= T.FIELD_X && f.z >= 0 && f.z <= T.FIELD_Z
              && f.stamina >= 0 && f.stamina <= 1
              && Math.hypot(f.vx, f.vz) < T.ROLL_MAX_SPEED + 3
              && (f.state !== 'roll' || f.since <= T.ROLL_MAX_TIME + 0.1)
              && (f.state !== 'sulk' || f.since <= T.SULK_MAX + 0.1)
              && (f.state !== 'flat' || f.since <= T.FACEPLANT_TIME + 0.1)
              && (f.state !== 'back' || f.since < T.WALKBACK_MAX_TIME);
            if (!fine) throw new Error(`seed ${seed} at ${m.time.toFixed(2)}: ${JSON.stringify(f)}`);
          }
        }
        expect(m.events.at(-1)?.kind).toBe('end');
        const still = m.gained;
        m.step();
        expect(m.gained).toBe(still);
      }
    });
  }

  it('does not walk faster or slower for being told twice', () => {
    const walk = (every: number) => {
      const m = new Match({ seed: 1, squads: 1 });
      for (let i = 0; i < 240; i++) {
        if (i % every === 0) m.command(0, { squads: [0], kind: 'go', x: 0, z: 14 });
        m.step();
      }
      return m.squads[0][0]!.mx;
    };
    expect(walk(5)).toBeCloseTo(walk(1000), 0);
  });
});
