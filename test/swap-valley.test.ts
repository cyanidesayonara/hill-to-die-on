import { expect, test } from 'vitest';
import { VALLEY_GENERALS } from '../src/sim/generals.ts';
import { swapped } from './swapped.ts';

// 32 matches of 3 against 2 were played this way and none parted ways.
test.each([[2, 1], [3, 1], [3, 2]] as const)('general %i against %i: swapping the countries changes nothing', (one, two) => {
  for (let seed = 1; seed <= 2; seed++) expect(swapped(seed, 'valley', VALLEY_GENERALS[one - 1]!, VALLEY_GENERALS[two - 1]!)).toBeNull();
});
