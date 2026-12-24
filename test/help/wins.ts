import { expect } from 'vitest';
import { Match } from '../../src/sim/match.ts';
import { play, type Player } from '../../src/sim/players.ts';
import type { TerrainKind } from '../../src/sim/terrain.ts';

export function wins(n: number, terrain: TerrainKind, a: () => Player, b: () => Player, from = 2000) {
  let left = 0, right = 0, gain = 0;
  for (let i = 0; i < n; i++) {
    const m = play(new Match({ seed: from + i, terrain }), a(), b());
    if (m.winner === 0) left++;
    if (m.winner === 1) right++;
    gain += m.gained / n;
  }
  return { left, right, gain };
}

/** With about 45 decided matches, chance alone stays inside a quarter to
 *  three quarters more than 99 times in 100. */
export function expectFair(r: { left: number; right: number }): void {
  const share = r.left / (r.left + r.right);
  expect(r.left + r.right).toBeGreaterThan(25);
  expect(share).toBeGreaterThan(0.25);
  expect(share).toBeLessThan(0.75);
}
