import { expect, test } from 'vitest';
import { campaign } from '../src/sim/campaign.ts';
import { Match, type Side } from '../src/sim/match.ts';
import { makeRng } from '../src/sim/rng.ts';
import { HUT_UP, VALLEY_SECONDS } from '../src/sim/tuning.ts';
import { blocked, CAMP, clear, DEPTH, HALF, PASSES, ROADS, SITES, toward, walk } from '../src/sim/valley.ts';

const run = (m: Match, seconds: number) => { for (const end = m.time + seconds; m.time < end;) m.step(); };
const go = (m: Match, side: Side, squad: number, site: number) =>
  m.command(side, { squads: [squad], kind: 'go', x: SITES[site]!.x, z: SITES[site]!.z });

test('the same way round for both countries, and it always arrives', () => {
  const rng = makeRng(5);
  let walks = 0;
  while (walks < 400) {
    let x = (rng() - 0.5) * (HALF * 2 - 3);
    let z = 1.5 + rng() * (DEPTH - 3);
    const tx = (rng() - 0.5) * (HALF * 2 - 3);
    const tz = 1.5 + rng() * (DEPTH - 3);
    if (blocked(x, z) || blocked(tx, tz)) continue;
    walks++;
    const there = toward(x, z, tx, tz, -1);
    const mirrored = toward(-x, z, -tx, tz, 1);
    expect(mirrored.x).toBeCloseTo(-there.x, 9);
    expect(mirrored.z).toBe(there.z);
    let steps = 0;
    for (; steps < 700 && Math.hypot(tx - x, tz - z) > 1; steps++) {
      const p = toward(x, z, tx, tz, -1);
      const d = Math.hypot(p.x - x, p.z - z) || 1;
      const nx = x + ((p.x - x) / d) * Math.min(0.5, d);
      const nz = z + ((p.z - z) / d) * Math.min(0.5, d);
      if (!blocked(nx, nz)) { x = nx; z = nz; } else if (!blocked(nx, z)) x = nx; else if (!blocked(x, nz)) z = nz;
    }
    expect(steps).toBeLessThan(700);
  }
});

// Both ways round the rock are equally long there, and both took the left one.
test('from one middle hut to the next everybody goes round their own side', () => {
  const middle = SITES.filter((s) => s.x === 0);
  for (const from of middle) {
    for (const to of middle) {
      if (from === to) continue;
      expect(toward(from.x, from.z, to.x, to.z, -1).x).toBeLessThan(0);
      expect(toward(from.x, from.z, to.x, to.z, 1).x).toBeGreaterThan(0);
    }
  }
});

// Camps, middle huts and road corners used to lie exactly between two squares,
// and both countries were given the one to the right.
test('every hut, camp and bend is as far for one country as for the other', () => {
  const rng = makeRng(6);
  const spots = [{ x: -CAMP.x, z: CAMP.z }, ...SITES, ...ROADS.flatMap((r) => r.points)];
  for (let i = 0; i < 300; i++) {
    const x = rng() * (HALF - 2);
    const z = 1.5 + rng() * (DEPTH - 3);
    if (blocked(x, z)) continue;
    for (const s of spots) expect(walk(x, z, s.x, s.z)).toBeCloseTo(walk(-x, z, -s.x, s.z), 9);
  }
});

test('three passes and no other way through', () => {
  for (const z of PASSES) expect(clear(-CAMP.x + 32, z, CAMP.x - 32, z)).toBe(true);
  let gaps = 0;
  for (let z = 1; z < DEPTH; z++) if (!blocked(0, z) && blocked(0, z - 1)) gaps++;
  expect(gaps).toBe(3);
  // Straight over the rock it would be 28 m.
  expect(walk(0, PASSES[0], 0, PASSES[1])).toBeGreaterThan(50);
});

test('ten minutes: nobody leaves the field, stands in rock or stops being a number', () => {
  const m = new Match({ seed: 4, terrain: 'valley' });
  const left = campaign();
  const right = campaign();
  while (!m.over) {
    left(m, 0);
    right(m, 1);
    m.step();
    for (const f of m.fighters) {
      if (!(Math.abs(f.x) <= HALF && f.z >= 0 && f.z <= DEPTH) || blocked(f.x, f.z)) expect.unreachable(`fighter ${f.id} at ${f.x}, ${f.z}`);
    }
  }
  expect(m.time).toBeCloseTo(VALLEY_SECONDS, 1);
});

test('a squad puts up a hut, the border goes round it, porters bring tea', () => {
  const m = new Match({ seed: 1, terrain: 'valley' });
  go(m, 0, 1, 4);
  run(m, 60);
  const hut = m.supply!.huts[4]!;
  expect(hut.owner).toBe(0);
  m.command(0, { squads: [1], kind: 'go', x: -CAMP.x, z: CAMP.z });
  run(m, 60);
  expect(m.borderAt(PASSES[1])).toBeGreaterThan(1.5);
  expect(hut.tea).toBeGreaterThan(0);
  expect(m.supply!.spilled).toEqual([0, 0]);
});

test('opponents on the road: the tea stays on it, and the hut comes down', () => {
  const m = new Match({ seed: 1, terrain: 'valley' });
  go(m, 0, 1, 3);
  run(m, 20 + HUT_UP);
  const hut = m.supply!.huts[3]!;
  expect(hut.owner).toBe(0);
  // Straight to the road between camp and hut. They only have to stand there.
  const riders = m.squads[1][4]!;
  for (const f of m.fighters) if (f.side === 1 && f.squad === riders.id) { f.x = -30 - f.file; f.z = 41 + f.rank; }
  Object.assign(riders, { x: -30, z: 42 });
  m.command(1, { squads: [riders.id], kind: 'hold' });
  m.command(0, { squads: [1], kind: 'hold' });
  let fell = 0;
  while (m.time < 300) {
    m.step();
    fell += m.events.filter((e) => e.kind === 'hut' && !e.up).length;
  }
  expect(m.supply!.spilled[0]).toBeGreaterThan(10);
  // The squad beside it may put it up again. That is what it costs them.
  expect(fell).toBeGreaterThan(0);
});

test('rest is quick with tea and slow without', () => {
  const tired = (x: number, z: number) => {
    const m = new Match({ seed: 1, terrain: 'valley' });
    for (const f of m.fighters) if (f.side === 0 && f.squad === 0) { f.x += x + 41; f.z += z - m.squads[0][0]!.z; f.stamina = 0.2; }
    Object.assign(m.squads[0][0]!, { x, z });
    run(m, 5);
    return m.squads[0][0]!.stamina - 0.2;
  };
  expect(tired(-46, 44)).toBeGreaterThan(4 * tired(-20, 42));
});
