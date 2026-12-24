import { expect, it } from 'vitest';
import { charge, plan } from '../src/sim/players.ts';
import { wins } from './help/wins.ts';

it('a simple plan beats a side that only charges: hill', () => {
  const a = wins(14, 'hill', plan, charge);
  const b = wins(14, 'hill', charge, plan, 3000);
  expect(a.left + b.right).toBeGreaterThan(2 * (a.right + b.left));
});
