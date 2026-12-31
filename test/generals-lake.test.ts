import { expect, it } from 'vitest';
import { HILL_GENERALS } from '../src/sim/generals.ts';
import { wins } from './help/wins.ts';

// The last step is the smallest one on ice: 120 to 49 in 192 matches, against
// 160 to 18 for the one before it. So it takes more matches to see it.
it.each([[2, 10], [3, 10], [4, 30]])('on the ice, general %i beats the one before him, from either side', (i, n) => {
  const he = () => HILL_GENERALS[i - 1]!();
  const before = () => HILL_GENERALS[i - 2]!();
  const a = wins(n, 'lake', he, before);
  const b = wins(n, 'lake', before, he, 3000);
  expect(a.left + b.right).toBeGreaterThan(1.3 * (a.right + b.left));
}, 180_000);
