import { expect, test } from 'vitest';
import { HILL_GENERALS } from '../src/sim/generals.ts';
import { swapped } from './swapped.ts';

test.each([[4, 4], [4, 3], [3, 1]] as const)('on the ice, general %i against %i: swapping the countries changes nothing', (one, two) => {
  for (let seed = 1; seed <= 3; seed++) expect(swapped(seed, 'lake', HILL_GENERALS[one - 1]!, HILL_GENERALS[two - 1]!)).toBeNull();
});
