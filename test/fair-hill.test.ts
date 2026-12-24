import { it } from 'vitest';
import { charge } from '../src/sim/players.ts';
import { expectFair, wins } from './help/wins.ts';

it('equal sides win about equally often: hill', () => {
  expectFair(wins(50, 'hill', charge, charge));
});
