import { expect, it } from 'vitest';
import { GENERALS } from '../src/sim/generals.ts';
import { wins } from './help/wins.ts';

it.each([1, 2, 3])('general %i beats the one before him, from either side', (i) => {
  let seed = 0;
  const he = () => GENERALS[i]!(seed++);
  const before = () => GENERALS[i - 1]!(seed++);
  const a = wins(8, 'hill', he, before);
  const b = wins(8, 'hill', before, he, 3000);
  expect(a.left + b.right).toBeGreaterThan(2 * (a.right + b.left));
});
