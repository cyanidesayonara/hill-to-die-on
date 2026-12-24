import { expect, test } from 'vitest';
import { Match, type Fighter } from '../src/sim/match.ts';
import { VALLEY_GENERALS } from '../src/sim/generals.ts';
import { charge, plan, type Player } from '../src/sim/players.ts';
import type { TerrainKind } from '../src/sim/terrain.ts';

/**
 * Two armies that are mirror images of each other must stay that way. If they
 * do not, some rule knows left from right and one country has it easier. It
 * takes hundreds of matches to see that in the results and seconds here.
 */
function mirrored(seed: number, player: () => Player, seconds: number, terrain: TerrainKind = 'hill'): number {
  const m = new Match({ seed, terrain });
  const pairs: [Fighter, Fighter][] = [];
  for (const a of m.fighters.filter((f) => f.side === 0)) {
    const files = m.squads[0][a.squad]!.files;
    const b = m.fighters.find((f) => f.side === 1 && f.squad === a.squad && f.rank === a.rank && f.file === files - 1 - a.file)!;
    Object.assign(b, { mass: a.mass, rest: a.rest, x: -a.x, z: a.z });
    pairs.push([a, b]);
  }
  // The dice and the beat of the shoving are the same for both.
  const inside = m as unknown as { rng: () => number; beat: [number[], number[]] };
  inside.rng = () => 0.5;
  inside.beat[1] = [...inside.beat[0]];
  m.squads[0].forEach((s, i) => { if (s.machine) m.squads[1][i]!.machine!.load = s.machine.load; });
  const left = player();
  const right = player();
  let worst = 0;
  while (m.time < seconds) {
    left(m, 0);
    right(m, 1);
    m.step();
    for (const [a, b] of pairs) worst = Math.max(worst, Math.abs(a.x + b.x), Math.abs(a.z - b.z));
  }
  return worst;
}

// Rounding errors grow in a crowd, so this cannot run a whole match. After
// ten seconds they are far below a millimeter; a real difference is not.
test.each([['charge', charge], ['plan', plan]] as const)('%s: neither side has it easier', (_, player) => {
  for (let seed = 1; seed <= 8; seed++) expect(mirrored(seed, player, 10)).toBeLessThan(0.0001);
});

// They meet after about 20 seconds here, and the first huts go up on the way.
test.each([1, 2, 3])('valley, general %i: neither side has it easier', (i) => {
  for (let seed = 1; seed <= 3; seed++) expect(mirrored(seed, VALLEY_GENERALS[i - 1]!, 27, 'valley')).toBeLessThan(0.0001);
});
