import { describe, expect, it } from 'vitest';
import { Match } from '../src/sim/match.ts';
import { COUNTRY } from '../src/view/look.ts';
import { Alarm } from '../src/view/alarm.ts';
import { fill, LINES, statement } from '../src/view/news.ts';

describe('the news', () => {
  const lines = Object.values(LINES).flat() as string[];
  it('has no line that belongs to one country', () => {
    for (const line of lines) {
      for (const name of [...COUNTRY, 'Round', 'Square']) expect(line).not.toContain(name);
      expect(fill(line, 0)).not.toMatch(/[{}]/);
      // Swapping the countries has to give exactly the other side's line.
      const swapped = fill(line, 0).replaceAll(COUNTRY[0], '#').replaceAll(COUNTRY[1], COUNTRY[0]).replaceAll('#', COUNTRY[1]);
      expect(swapped).toBe(fill(line, 1));
    }
  });
  it('lets both governments win, whatever happened', () => {
    for (const x of [-6, 0, 6]) {
      const m = new Match({ seed: 1 });
      m.border.fill(x);
      expect(statement(m, 0)).toMatch(/^Victory/);
      expect(statement(m, 1)).toMatch(/^Victory/);
      const flipped = new Match({ seed: 1 });
      flipped.border.fill(-x);
      expect(statement(flipped, 1)).toBe(statement(m, 0));
    }
  });
});

describe('the alarm', () => {
  // Two squads walk into each other and stay there.
  const calls = (seen: boolean) => {
    const m = new Match({ seed: 2, terrain: 'flat', squads: 1 });
    const alarm = new Alarm(m, () => seen);
    let n = 0;
    for (const side of [0, 1] as const) m.command(side, { squads: [0], kind: 'push' });
    for (let i = 0; i < 60 * 11; i++) { m.step(); if (alarm.update()) n++; }
    return { n, last: alarm.last };
  };
  it('calls once for a fight nobody watches, with the squad and the place', () => {
    const { n, last } = calls(false);
    expect(n).toBe(1);
    expect(last!.squad).toBe(0);
    expect(Math.abs(last!.x)).toBeLessThan(4);
  });
  it('keeps quiet about what the player can see', () => expect(calls(true).n).toBe(0));
});
