import { expect, it } from 'vitest';
import { opponent } from '../src/sim/opponent.ts';
import { charge, idle, plan } from '../src/sim/players.ts';
import { wins } from './help/wins.ts';

it('the computer beats a charge, and loses to a plan', () => {
  let seed = 0;
  const computer = () => opponent(seed++);
  const c = wins(16, 'hill', charge, computer);
  expect(c.right).toBeGreaterThan(c.left);
  const p = wins(12, 'hill', plan, computer);
  expect(p.left).toBeGreaterThan(p.right);
});

it('doing nothing loses', () => {
  expect(wins(4, 'hill', idle, () => opponent(9)).right).toBe(4);
});

it('shoving uphill is harder than shoving downhill', () => {
  expect(wins(8, 'ramp', charge, charge).right).toBe(8);
});
