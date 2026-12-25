import { expect, it } from 'vitest';
import { VALLEY_GENERALS } from '../src/sim/generals.ts';
import { wins } from './help/wins.ts';

it.each([1, 2])('valley: general %i beats the one before him, from either side', (i) => {
  const he = VALLEY_GENERALS[i]!;
  const before = VALLEY_GENERALS[i - 1]!;
  const a = wins(10, 'valley', he, before);
  const b = wins(10, 'valley', before, he, 3000);
  expect(a.left + b.right).toBeGreaterThan(1.5 * (a.right + b.left));
}, 180_000);
