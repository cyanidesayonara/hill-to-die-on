import { expect, test } from 'vitest';
import type { Command, Side } from '../src/sim/match.ts';
import { Match } from '../src/sim/match.ts';
import { MATCHUP, plan, shoveAt, viewer } from '../src/sim/players.ts';
import { campaign } from '../src/sim/campaign.ts';
import { STEP } from '../src/sim/tuning.ts';
import { CHAPTERS, sparring, Teacher, type Pupil } from '../src/story/chapters.ts';
import { CALLED, RANKS, SCENES } from '../src/story/script.ts';

const set = (n: number, seed: number) => {
  const c = CHAPTERS[n]!;
  return new Match({ seed, terrain: c.terrain, seconds: c.seconds, squads: c.arms.length, arms: [c.arms, c.arms], television: c.television });
};

/** Does what the porter says, about as fast as somebody who reads it first. */
function pupil(n: number, seed: number): { match: Match; learned: number; took: number[] } {
  const c = CHAPTERS[n]!;
  const match = set(n, seed);
  const teacher = new Teacher(c);
  const right = c.lesson ? sparring(() => teacher.foe) : c.general();
  // A player on foot, for when there is nothing special to do.
  const left = c.lesson ? null : c.terrain === 'valley' ? campaign() : viewer(plan());
  const selected = new Set<number>();
  const chase = new Map<number, number>();
  const took: number[] = [];
  let since = 0;
  const order = (command: Command) => match.command(0, command);
  while (!match.over && match.time < 700) {
    since += STEP;
    const l = teacher.lesson;
    if (l && since > 2.5 && Math.round(match.time * 60) % 30 === 0) {
      const s = match.squads[0][0]!;
      const foe = match.squads[1][0]!;
      if (n === 0) {
        const at = teacher.at;
        if (at === 0) selected.add(0);
        else if (at === 1) order({ squads: [0], kind: 'go', x: l.spot!.x, z: l.spot!.z });
        else if (at === 4) order({ squads: [0], kind: 'hold' });
        else if (at === 5) order({ squads: [0], kind: 'brace' });
        else if (foe.up > 0) shoveAt(match, s, foe);
      } else if (n === 1 && teacher.at === 0) { selected.clear(); selected.add(0); } else if (n === 1 && teacher.at === 1) {
        for (const q of match.squads[0]) chase.set(q.id, match.squads[1].find((o) => (MATCHUP[q.arm][o.arm] ?? 0) > 0)!.id);
      } else if (n === 2) chase.set(teacher.at === 0 ? 3 : 4, 0);
      else if (n === 3) order({ squads: [5], kind: 'aim', at: 1 });
    }
    if (!c.lesson && !(n < 3 && teacher.waits)) left!(match, 0);
    if (teacher.waits) match.seconds += STEP; else right(match, 1);
    match.step();
    if (teacher.step(match, selected, chase, STEP)) { took.push(since); since = 0; }
  }
  return { match, learned: teacher.at, took };
}

test('the first chapter can be learned by doing what it says', () => {
  for (let seed = 1; seed <= 24; seed++) {
    const { match, learned, took } = pupil(0, seed);
    expect(learned, `seed ${seed}, after ${took.map((t) => t.toFixed(0))}`).toBe(CHAPTERS[0]!.lessons.length);
    expect(match.over).toBe(true);
    // Long enough to read, short enough for a first chapter.
    expect(Math.min(...took), `seed ${seed}`).toBeGreaterThan(1.4);
    expect(took.at(-1)).toBeGreaterThan(5);
    // One in three used to hang in the lesson about resting.
    expect(Math.max(...took), `seed ${seed}`).toBeLessThan(35);
    expect(match.time).toBeGreaterThan(30);
    expect(match.time).toBeLessThan(150);
  }
});

test.each([1, 2, 3, 4, 5, 6])('chapter %i shows all its lessons before the whistle', (n) => {
  const { match, learned } = pupil(n, 11);
  expect(match.over).toBe(true);
  expect(learned).toBe(CHAPTERS[n]!.lessons.length);
  // A lesson that waits has cost nobody any time.
  expect(match.seconds).toBeGreaterThanOrEqual(CHAPTERS[n]!.seconds);
});

test('nobody has to do as they are told to get on', () => {
  // Every lesson that stops the match goes on by itself, or needs one press.
  for (const c of CHAPTERS.slice(1)) {
    for (const l of c.lessons.filter((q) => q.waits)) {
      const match = new Match({ seed: 1, terrain: c.terrain, squads: c.arms.length, arms: [c.arms, c.arms] });
      match.squads[0][0]!.target = { x: 0, z: 0, fx: 1, fz: 0 };
      const p: Pupil = { match, selected: new Set([0]), chase: new Map(), since: 99, held: 99 };
      expect(l.done(p), String(typeof l.say === 'string' ? l.say : l.say.mouse)).toBe(true);
    }
  }
});

test('both countries say equally much and take turns to begin', () => {
  const said = [0, 0];
  const words = [0, 0];
  const first = [0, 0];
  for (const s of SCENES) {
    const lines = s.beats.filter((b) => b.say && /[01]$/.test(b.who!)).map((b) => ({ side: Number(b.who!.at(-1)) as Side, n: b.say!.split(' ').length }));
    for (const l of lines) { said[l.side]!++; words[l.side]! += l.n; }
    first[lines[0]!.side]!++;
  }
  expect(said[0]).toBe(said[1]);
  expect(first[0]).toBe(first[1]);
  expect(Math.abs(words[0]! - words[1]!)).toBeLessThan(words[0]! * 0.08);
});

test('every scene can be staged', () => {
  expect(SCENES.length).toBe(CHAPTERS.length + 1);
  expect(RANKS.length).toBe(SCENES.length);
  for (const s of SCENES) {
    expect(s.beats[0]!.set).toBeDefined();
    let there = new Set<string>();
    for (const b of s.beats) {
      if (b.set) there = new Set(Object.keys(b.put!));
      for (const who of [b.who, ...Object.keys(b.act ?? {}), ...Object.keys(b.go ?? {})]) {
        // Television can be heard without being there.
        if (who && who !== 'reporter') expect(there, `${s.title}: ${who} in "${b.say ?? ''}"`).toContain(who);
      }
      expect(b.say ? b.who && CALLED[b.who] : b.for, `${s.title}: a beat with nothing in it`).toBeTruthy();
      expect((b.say ?? '').length).toBeLessThan(130);
    }
  }
});
