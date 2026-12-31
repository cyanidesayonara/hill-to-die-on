import { Match, type Fighter } from '../src/sim/match.ts';
import type { TerrainKind } from '../src/sim/terrain.ts';
import type { Player } from '../src/sim/players.ts';
import { makeRng } from '../src/sim/rng.ts';

/** Smaller than this is rounding. */
const TINY = 1e-6;
/** What points the other way in a mirror. Everything else stays as it is. */
const FLIPS = new Set(['x', 'vx', 'fx', 'mx']);
const OWN = new Set(['id', 'side', 'squad', 'file', 'rank', 'foe']);

/** Takes the rounding out of b, which should be the mirror image of a. */
function snap(a: object, b: object): void {
  const to = b as Record<string, unknown>;
  for (const [k, v] of Object.entries(a)) {
    if (OWN.has(k) || typeof v !== 'number' || typeof to[k] !== 'number') continue;
    const x = FLIPS.has(k) ? -v : v;
    if (Math.abs(x - to[k]) < TINY) to[k] = x;
  }
}

/**
 * Plays a match and the same match with the countries swapped, side by side.
 * Returns when they part ways, or null if they never do. Two armies that do
 * the same thing at the same moment never hold a hut behind each other's, and
 * that is where the left one had it easier.
 */
export function swapped(seed: number, terrain: TerrainKind, one: () => Player, two: () => Player): string | null {
  const a = new Match({ seed, terrain });
  const b = new Match({ seed, terrain });
  const pairs = a.fighters.map((f): [Fighter, Fighter] => {
    const files = a.squads[f.side][f.squad]!.files;
    const g = b.fighters.find((o) => o.side !== f.side && o.squad === f.squad && o.rank === f.rank && o.file === files - 1 - f.file)!;
    Object.assign(g, { mass: f.mass, rest: f.rest, x: -f.x, z: f.z });
    return [f, g];
  });
  const squads = ([0, 1] as const).flatMap((side) => a.squads[side].map((s, i) => [s, b.squads[side === 0 ? 1 : 0][i]!] as const));
  for (const [s, t] of squads) if (s.machine && t.machine) t.machine.load = s.machine.load;
  // The same dice for both, new ones every step. Only what is thrown goes
  // exactly where it was aimed, or it would have to miss the other way.
  let dice = 0.5;
  const roll = makeRng(seed);
  type Inside = Record<'throwStone' | 'work', (...x: unknown[]) => void> & { rng: () => number; beat: [number[], number[]] };
  const [ia, ib] = [a, b].map((m) => m as unknown as Inside) as [Inside, Inside];
  for (const m of [ia, ib]) {
    let aiming = false;
    m.rng = () => (aiming ? 0.5 : dice);
    for (const k of ['throwStone', 'work'] as const) {
      const real = m[k].bind(m);
      m[k] = (...x) => { aiming = true; real(...x); aiming = false; };
    }
  }
  ib.beat = [[...ia.beat[1]], [...ia.beat[0]]];
  const [a0, a1, b0, b1] = [one(), two(), one(), two()];
  let steps = 0;
  while (!a.over) {
    dice = roll();
    a0(a, 0); a1(a, 1); b1(b, 0); b0(b, 1);
    a.step(); b.step();
    // Rounding does not grow far in a sixth of a second, and looking is slow.
    if (++steps % 10 !== 0 && !a.over) continue;
    const at = `after ${a.time.toFixed(1)} s`;
    for (const [f, g] of pairs) {
      if (Math.abs(f.x + g.x) > TINY || Math.abs(f.z - g.z) > TINY || f.state !== g.state) return `fighter ${f.id} ${at}`;
      snap(f, g);
    }
    for (let i = 0; i < a.border.length; i++) {
      if (Math.abs(a.border[i]! + b.border[i]!) > TINY) return `post ${i} ${at}`;
      b.border[i] = -a.border[i]!;
    }
    for (const [s, t] of squads) {
      snap(s, t);
      if (s.target && t.target) snap(s.target, t.target);
      if (s.machine && t.machine) snap(s.machine, t.machine);
    }
  }
  return null;
}
