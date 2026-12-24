import { describe, expect, it } from 'vitest';
import { Match } from '../src/sim/match.ts';
import { duel, type Corner } from '../tools/duel.ts';
import type { TerrainKind } from '../src/sim/terrain.ts';

/** Averages over some matches, because one shove can go either way. */
function many(a: Corner, b: Corner, terrain: TerrainKind = 'flat', seconds = 10) {
  const n = 12;
  let moved = 0, left = 0, right = 0;
  for (let seed = 0; seed < n; seed++) {
    const r = duel(100 + seed, a, b, terrain, seconds);
    moved += r.moved / n; left += r.falls[0] / n; right += r.falls[1] / n;
  }
  return { moved, left, right };
}

describe('one squad against one', () => {
  it('push beats hold', () => {
    const r = many({ order: 'push' }, { order: 'hold' });
    expect(r.moved).toBeGreaterThan(2);
    expect(r.right).toBeGreaterThan(r.left + 2);
  });
  it('brace beats push', () => {
    const r = many({ order: 'push' }, { order: 'brace' });
    expect(Math.abs(r.moved)).toBeLessThan(1);
    expect(r.left).toBeGreaterThan(r.right + 1);
  });
  it('fresh beats tired', () => {
    const r = many({ order: 'push' }, { order: 'push', stamina: 0.2 });
    expect(r.moved).toBeGreaterThan(3);
    expect(r.right).toBeGreaterThan(r.left + 1);
  });
  it('deep beats wide where they meet', () => {
    const r = many({ order: 'push', files: 2 }, { order: 'push', files: 4 });
    expect(r.moved).toBeGreaterThan(0.5);
    expect(r.right).toBeGreaterThan(r.left);
  });
  it('downhill beats uphill', () => {
    const r = many({ order: 'push' }, { order: 'push' }, 'ramp');
    expect(r.moved).toBeLessThan(-3);
    expect(r.left).toBeGreaterThan(r.right + 2);
  });
  it('a shove is slower than a walk', () => {
    const r = many({ order: 'push' }, { order: 'hold' }, 'flat', 4);
    // Slower than a walk, or it looks like sliding furniture.
    expect(r.moved / 4).toBeLessThan(1);
  });
});

it('stepping back from a hard push drops the pushers on their faces', () => {
  let flat = 0;
  for (let seed = 0; seed < 10; seed++) {
    const m = new Match({ seed, terrain: 'flat', squads: 1, arms: [['none'], ['none']] });
    for (const [side, home] of [[0, -1], [1, 1]] as const) m.command(side, { squads: [0], kind: 'go', x: home * 0.55, z: 14, fx: -home, fz: 0 });
    for (let i = 0; i < 420; i++) m.step();
    m.command(0, { squads: [0], kind: 'brace' });
    m.command(1, { squads: [0], kind: 'push' });
    for (let i = 0; i < 150; i++) m.step();
    m.command(0, { squads: [0], kind: 'fallback' });
    for (let i = 0; i < 90; i++) m.step();
    flat += m.cost[1].faceplants;
    expect(m.cost[0].faceplants).toBe(0);
  }
  // The front rank is four. Most of it, most of the time.
  expect(flat / 10).toBeGreaterThan(2);
});
