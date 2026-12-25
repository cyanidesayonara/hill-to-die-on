// A player who clicks anywhere, all the time. Whatever they order, nobody may
// leave the field, fly, or stand still on the way with nobody in the way.
import { expect, test } from 'vitest';
import { HILL_GENERALS, VALLEY_GENERALS } from '../src/sim/generals.ts';
import { Match } from '../src/sim/match.ts';
import { shoveAt } from '../src/sim/players.ts';
import { makeRng } from '../src/sim/rng.ts';
import { blocked } from '../src/sim/valley.ts';

function careless(terrain: 'hill' | 'valley', seed: number) {
  const r = makeRng(seed * 7 + 1);
  const m = new Match({ seed, terrain });
  const generals = terrain === 'valley' ? VALLEY_GENERALS : HILL_GENERALS;
  const other = generals[Math.floor(r() * generals.length)]!();
  const { half, depth } = m.terrain;
  const since = m.fighters.map(() => ({ x: 0, z: 0, t: 0 }));
  let next = 0;
  let out = 0;
  let fastest = 0;
  let stood = 0;
  while (!m.over) {
    other(m, 1);
    if (m.time > next) {
      next = m.time + r() * 8;
      const squads = m.squads[0].filter(() => r() < 0.4).map((s) => s.id);
      const k = r();
      if (k < 0.5) {
        for (const q of squads) {
          m.command(0, {
            squads: [q], kind: 'go', x: (r() * 2.4 - 1.2) * half, z: (r() * 1.4 - 0.2) * depth,
            ...(r() < 0.4 ? { fx: r() - 0.5, fz: r() - 0.5 } : {}), ...(r() < 0.4 ? { files: Math.floor(r() * 12) - 1 } : {}),
          });
        }
      } else if (k < 0.7) {
        const o = m.squads[1][Math.floor(r() * m.squads[1].length)]!;
        for (const q of squads) shoveAt(m, m.squads[0][q]!, o);
      } else if (k < 0.75) m.command(0, { squads, kind: 'aim', at: r() < 0.5 ? null : Math.floor(r() * 6) });
      else m.command(0, { squads, kind: (['push', 'hold', 'brace', 'fallback'] as const)[Math.floor(r() * 4)]! });
    }
    m.step();
    for (const f of m.fighters) {
      // Written so that a number that is not one counts as outside.
      if (!(Math.abs(f.x) <= half && f.z >= 0 && f.z <= depth) || (m.supply && blocked(f.x, f.z))) out++;
      const v = Math.sqrt(f.vx ** 2 + f.vz ** 2);
      if (f.state === 'up' && !(v <= fastest)) fastest = v;
      const s = m.squads[f.side][f.squad]!;
      const w = since[f.id]!;
      const far = s.target && Math.hypot(s.target.x - f.x, s.target.z - f.z) > 7;
      const walks = f.state === 'up' && s.order === 'go' && far && !s.contact;
      if (!walks || Math.hypot(f.x - w.x, f.z - w.z) > 1) Object.assign(w, { x: f.x, z: f.z, t: m.time });
      stood = Math.max(stood, m.time - w.t);
    }
  }
  return { out, fastest, stood };
}

test.each([['hill', 8], ['valley', 6]] as const)('%s: careless orders break nothing', (terrain, n) => {
  for (let seed = 1; seed <= n; seed++) {
    const r = careless(terrain, seed);
    if (process.env['SHOW']) console.log(terrain, seed, r.out, r.fastest.toFixed(1), r.stood.toFixed(1));
    expect(r.out).toBe(0);
    expect(r.fastest).toBeLessThan(11);
    expect(r.stood).toBeLessThan(20);
  }
}, 120_000);
