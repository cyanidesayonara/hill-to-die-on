import { expect, it } from 'vitest';
import { LEVELS, Quality } from '../src/view/quality.ts';

/** Where it ends up on a device that needs this long at each level. */
const settle = (ms: (level: number) => number, frames = 3000) => {
  const q = new Quality();
  let changes = 0;
  for (let i = 0; i < frames; i++) if (q.frame(ms(q.level))) changes++;
  return { level: q.level, changes };
};

it('leaves a fast device alone', () => expect(settle(() => 16.7)).toEqual({ level: 0, changes: 0 }));
it('gives up no more than it has to', () => expect(settle((l) => [40, 28, 18, 12][l]!)).toEqual({ level: 2, changes: 2 }));
it('stays low where that is still slow, but better', () => expect(settle((l) => [90, 70, 60, 50][l]!).level).toBe(LEVELS.length - 1));
it('gives everything back when nothing helped', () => expect(settle(() => 33.3).level).toBe(0));
it('does not mind one long break', () => {
  const q = new Quality();
  for (let i = 0; i < 1000; i++) expect(q.frame(i % 100 === 0 ? 5000 : 16)).toBe(false);
});
