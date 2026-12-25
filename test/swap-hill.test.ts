import { expect, test } from 'vitest';
import { HILL_GENERALS } from '../src/sim/generals.ts';
import { swapped } from './swapped.ts';

test.each([[2, 1], [3, 2], [4, 3], [4, 1]] as const)('general %i against %i: swapping the countries changes nothing', (one, two) => {
  for (let seed = 1; seed <= 3; seed++) expect(swapped(seed, 'hill', HILL_GENERALS[one - 1]!, HILL_GENERALS[two - 1]!)).toBeNull();
});
