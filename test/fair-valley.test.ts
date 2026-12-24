import { it } from 'vitest';
import { VALLEY_GENERALS } from '../src/sim/generals.ts';
import { expectFair, wins } from './help/wins.ts';

it('equal sides win about equally often: valley', () => {
  expectFair(wins(30, 'valley', VALLEY_GENERALS[2]!, VALLEY_GENERALS[2]!));
  // Thirty matches of ten minutes each.
}, 240_000);
