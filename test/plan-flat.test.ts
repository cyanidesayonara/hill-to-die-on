import { expect, it } from 'vitest';
import { charge, plan } from '../src/sim/players.ts';
import { wins } from './help/wins.ts';

// Twice as many matches as on the hill: the edge is smaller here, and 28
// matches were too few to tell 2 to 1 from 4 to 1.
it('a simple plan beats a side that only charges: flat', () => {
  const a = wins(28, 'flat', plan, charge);
  const b = wins(28, 'flat', charge, plan, 3000);
  expect(a.left + b.right).toBeGreaterThan(2 * (a.right + b.left));
});
