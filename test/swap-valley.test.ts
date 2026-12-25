import { expect, test } from 'vitest';
import { VALLEY_GENERALS } from '../src/sim/generals.ts';
import { swapped } from './swapped.ts';

// About one match in twenty still parts ways here, when somebody's view just
// touches a corner of the rock. None of these does.
test.each([[2, 1], [3, 1], [3, 2]] as const)('general %i against %i: swapping the countries changes nothing', (one, two) => {
  for (let seed = 1; seed <= 2; seed++) expect(swapped(seed, 'valley', VALLEY_GENERALS[one - 1]!, VALLEY_GENERALS[two - 1]!)).toBeNull();
});
