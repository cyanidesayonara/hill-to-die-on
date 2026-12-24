import type { Match } from '../../src/sim/match.ts';

/** Closer than this, two people are in the same scrum. */
const TOUCH = 1.1;
/** So many pairs, or two squads are only passing each other. */
const PAIRS = 2;

/** Share of everyone standing who is in a knot: three squads or more, from
 *  both sides, all tangled up with each other. */
export function knotted(m: Match): number {
  const men = m.fighters.filter((f) => f.state === 'up');
  const n = m.squads[0].length;
  const squad = (f: { side: number; squad: number }) => f.side * n + f.squad;
  const pairs = new Array<number>(4 * n * n).fill(0);
  for (let i = 0; i < men.length; i++) {
    for (let j = i + 1; j < men.length; j++) {
      const a = men[i]!;
      const b = men[j]!;
      if (squad(a) !== squad(b) && Math.hypot(a.x - b.x, a.z - b.z) < TOUCH) {
        pairs[Math.min(squad(a), squad(b)) * 2 * n + Math.max(squad(a), squad(b))]!++;
      }
    }
  }
  const group = Array.from({ length: 2 * n }, (_, i) => i);
  for (let a = 0; a < 2 * n; a++) {
    for (let b = a + 1; b < 2 * n; b++) {
      if (pairs[a * 2 * n + b]! < PAIRS) continue;
      const from = group[b]!;
      const to = group[a]!;
      group.forEach((g, i) => { if (g === from) group[i] = to; });
    }
  }
  const inKnot = (f: { side: number; squad: number }) => {
    const all = group.flatMap((g, i) => (g === group[squad(f)] ? [i] : []));
    return all.length > 2 && all.some((i) => i < n) && all.some((i) => i >= n);
  };
  return men.filter(inKnot).length / Math.max(1, men.length);
}
