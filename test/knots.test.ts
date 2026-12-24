import { expect, it } from 'vitest';
import { Match } from '../src/sim/match.ts';
import { opponent } from '../src/sim/opponent.ts';
import { charge, idle, plan, play, type Player } from '../src/sim/players.ts';
import { knotted } from './help/knots.ts';

/** Average share of people in a knot during the last minute. */
function lastMinute(n: number, a: (seed: number) => Player, b: (seed: number) => Player): number {
  let sum = 0;
  let looks = 0;
  for (let seed = 500; seed < 500 + n; seed++) {
    const m = new Match({ seed });
    const left = a(seed);
    let next = 120;
    play(m, (match, side) => {
      left(match, side);
      if (match.time < next) return;
      next += 1;
      sum += knotted(match);
      looks++;
    }, b(seed));
  }
  return sum / looks;
}

// Before squads made room for each other these were 0.35, 0.27 and 0.24.
it('the match does not end in one knot, whoever plays', () => {
  expect(lastMinute(12, plan, opponent)).toBeLessThan(0.18);
  expect(lastMinute(12, (s) => opponent(s + 1), opponent)).toBeLessThan(0.18);
  expect(lastMinute(12, charge, opponent)).toBeLessThan(0.18);
});

it('squads told to stand close together still get there', () => {
  const m = new Match({ seed: 5 });
  play(m, (match) => {
    if (match.time > 0) return;
    match.command(0, { squads: [0, 1], kind: 'push' });
    match.command(0, { squads: [0], kind: 'go', x: -12, z: 12 });
    match.command(0, { squads: [1], kind: 'go', x: -12, z: 15.5 });
  }, idle());
  expect(m.squads[0][0]!.order).toBe('hold');
  expect(m.squads[0][1]!.order).toBe('hold');
  expect(Math.hypot(m.squads[0][0]!.mx + 12, m.squads[0][0]!.mz - 12)).toBeLessThan(1);
  expect(Math.hypot(m.squads[0][1]!.mx + 12, m.squads[0][1]!.mz - 15.5)).toBeLessThan(1);
});
