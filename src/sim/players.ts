import type { Arm, Match, Side, Squad } from './match.ts';
import { FIELD_Z, POST_LIMIT, SQUADS } from './tuning.ts';

/**
 * Scripted players for tests. They give orders through Match.command like the
 * mouse does and see nothing the picture does not show.
 */
export type Player = (match: Match, side: Side) => void;

/** Runs a player a few times a second, as a hand on a mouse would. */
export function every(seconds: number, play: Player): Player {
  let next = 0;
  return (m, side) => {
    if (m.time < next) return;
    next = m.time + seconds;
    play(m, side);
  };
}

export const idle = (): Player => () => {};

/** True if the ground rises toward them. Digging in there gives them the
 *  crest for free, and then they shove from above. */
export function below(m: Match, s: Squad, foe: Squad): boolean {
  const d = Math.hypot(foe.mx - s.mx, foe.mz - s.mz) || 1;
  const x = s.mx + ((foe.mx - s.mx) / d) * 2;
  const z = s.mz + ((foe.mz - s.mz) / d) * 2;
  return m.terrain.height(x, z) > m.terrain.height(s.mx, s.mz) + 0.15;
}

/** Meters slingers like to keep. Everyone in the squad can reach from here. */
const SLING_FROM = 9;

/** What each kind is good against, from -1 to 1. test/arms.test.ts plays the
 *  matches that say so. */
export const MATCHUP: Record<Arm, Partial<Record<Arm, number>>> = {
  none: {},
  shield: { pole: 1, sling: 1, mallet: -1 },
  pole: { mallet: 1, shield: -1, sling: 1 },
  mallet: { shield: 1, pole: -1, sling: 1 },
  sling: { shield: -1, mallet: 0.5, pole: 0.5 },
};

/** Shove toward a point a little behind an opposing squad. */
export function shoveAt(m: Match, s: Squad, foe: Squad): void {
  const d = Math.hypot(foe.mx - s.mx, foe.mz - s.mz) || 1;
  if (s.arm === 'sling' && !s.contact) {
    // For slingers, going for someone means going near enough to throw.
    if (d > SLING_FROM + 1.5) {
      m.command(s.side, {
        squads: [s.id], kind: 'go', fx: foe.mx - s.mx, fz: foe.mz - s.mz,
        x: foe.mx - ((foe.mx - s.mx) / d) * SLING_FROM, z: foe.mz - ((foe.mz - s.mz) / d) * SLING_FROM,
      });
    } else if (s.order !== 'hold') m.command(s.side, { squads: [s.id], kind: 'hold' });
    return;
  }
  if (s.order !== 'push') m.command(s.side, { squads: [s.id], kind: 'push' });
  m.command(s.side, {
    squads: [s.id], kind: 'go',
    x: foe.mx + ((foe.mx - s.mx) / d) * 3, z: foe.mz + ((foe.mz - s.mz) / d) * 3,
  });
}

/** Shove at whoever is nearest and never think of anything else. */
export const charge = (): Player => every(1, (m, side) => {
  for (const s of m.squads[side]) {
    const foe = nearestFoe(m, s);
    if (foe && s.up > 0) shoveAt(m, s, foe.squad);
  }
});

/** Walk up to the line and dig in there for the whole match. */
export const brace = (): Player => every(1, (m, side) => {
  const home = side === 0 ? -1 : 1;
  for (const s of m.squads[side]) {
    if (m.time < 1.5) m.command(side, { squads: [s.id], kind: 'go', x: home * 1.2, z: s.z, fx: -home, fz: 0 });
    else if (s.order !== 'brace' && (!s.target || s.contact)) m.command(side, { squads: [s.id], kind: 'brace' });
  }
});

export function nearestFoe(m: Match, s: Squad): { squad: Squad; d: number } | null {
  let best: { squad: Squad; d: number } | null = null;
  for (const o of m.squads[s.side === 0 ? 1 : 0]) {
    if (o.up === 0) continue;
    const d = Math.hypot(o.mx - s.mx, o.mz - s.mz);
    if (!best || d < best.d) best = { squad: o, d };
  }
  return best;
}

/** Each squad has a stretch of the slope to look after. */
export const lane = (id: number): number => FIELD_Z * ((id + 0.5) / SQUADS);

/** Meters. Wider, and squads leave their stretch to join the heap. Narrower,
 *  and they walk past people who then hit them in the back. */
const MINE = { near: 5, band: 3.5 };

/** Is anybody near enough, or in this squad's own stretch, to be its business? */
export function business(m: Match, s: Squad): boolean {
  return m.squads[s.side === 0 ? 1 : 0].some((o) => o.up > 0
    && (Math.hypot(o.mx - s.mx, o.mz - s.mz) < MINE.near || Math.abs(o.mz - lane(s.id)) < MINE.band));
}

/** Carry the border forward where nobody is in the way. The border is what
 *  counts, and a heap in one place leaves the rest of it for free. */
export function stroll(m: Match, s: Squad): void {
  const home = s.side === 0 ? -1 : 1;
  const z = lane(s.id);
  const x = Math.max(-POST_LIMIT, Math.min(POST_LIMIT, m.borderAt(z) - home * 3));
  // With a direction given this ends a push, so they walk and do not wrestle.
  m.command(s.side, { squads: [s.id], kind: 'go', x, z, fx: -home, fz: 0 });
}

/** Seconds a squad needs to walk to the crest. */
const OPENING = 5;
/** Meters the plan goes out of its way for a better match. */
const TASTE = 2;

/**
 * Everyone walks to the crest one stretch further up than they started, so
 * shields meet poles, poles meet mallets and mallets meet slingers, all from
 * above and without crossing. Slingers stay behind the middle.
 */
export function oneUp(m: Match, side: Side, crest = 0.5): void {
  const home = side === 0 ? -1 : 1;
  const mine = m.squads[side];
  for (const s of mine) {
    const above = mine[s.id + 1];
    const x = home * (s.arm === 'sling' ? 9 : crest);
    const z = s.arm === 'sling' ? FIELD_Z / 2 : above ? above.z - 1 : s.z;
    m.command(side, { squads: [s.id], kind: 'go', x, z, fx: -home, fz: 0 });
  }
}

/** Stamina under which a squad with nobody close stands and rests. */
const TIRED = 0.35;
/** Dig in against a push until the other side is this much more tired, then
 *  shove. The best thing the plan knows: on flat ground it beat a charge 118
 *  to 72 without it and 163 to 23 with it. */
const PATIENCE = 0.2;
/** Meters that leaving a squad without an opponent is worth. More than half
 *  the hill, so it only happens when there are not enough opponents. */
const NOBODY = 20;

/**
 * Who takes whom, so that the four matches together are the best ones. When
 * every squad chose for itself, three of them chose the same opponent, and
 * the plan beat a charge 37 to 18 on the hill. Paired up it was 57 to 2.
 */
function pairs(m: Match, side: Side): Map<Squad, Squad> {
  const mine = m.squads[side].filter((s) => s.up > 0);
  const foes = m.squads[side === 0 ? 1 : 0].filter((o) => o.up > 0);
  const now = new Map<Squad, Squad>();
  let best = new Map<Squad, Squad>();
  let least = Infinity;
  const taken = new Set<Squad>();
  // Every way to do it. Four squads make 24, a few more when some are down.
  const next = (i: number, cost: number) => {
    const s = mine[i];
    if (!s) {
      if (cost < least) { least = cost; best = new Map(now); }
      return;
    }
    for (const o of foes) {
      if (taken.has(o)) continue;
      taken.add(o);
      now.set(s, o);
      next(i + 1, cost + Math.hypot(o.mx - s.mx, o.mz - s.mz) - (MATCHUP[s.arm][o.arm] ?? 0) * TASTE);
      taken.delete(o);
      now.delete(s);
    }
    next(i + 1, cost + NOBODY);
  };
  next(0, 0);
  return best;
}

/**
 * The simple plan: open one stretch up, then give every squad an opponent of
 * its own, dig in until that one is tired and then shove, catch breath when
 * nobody is close and walk the border forward where nobody is in the way.
 */
export const plan = (): Player => {
  let opened = false;
  return every(0.5, (m, side) => {
    if (!opened) { opened = true; oneUp(m, side); }
    if (m.time < OPENING) return;
    const match = pairs(m, side);
    for (const s of m.squads[side]) {
      if (s.up === 0) continue;
      const given = match.get(s);
      const foe = given ? { squad: given, d: Math.hypot(given.mx - s.mx, given.mz - s.mz) } : nearestFoe(m, s);
      if (!foe) continue;
      const order = (kind: 'brace' | 'hold') => {
        if (s.order !== kind) m.command(side, { squads: [s.id], kind });
      };
      if (foe.d > 6 && s.stamina < TIRED) { order('hold'); continue; }
      if (s.arm !== 'sling' && !business(m, s)) { stroll(m, s); continue; }
      const patient = s.contact && s.arm !== 'sling' && foe.squad.order === 'push'
        && foe.squad.stamina > s.stamina - PATIENCE;
      const wrong = (MATCHUP[s.arm][foe.squad.arm] ?? 0) < 0 && foe.squad.order === 'push';
      if (foe.d < 5 && (patient || (wrong && (s.contact || !below(m, s, foe.squad))))) order('brace');
      else shoveAt(m, s, foe.squad);
    }
  });
};

/** Plays one match with nobody watching. */
export function play(m: Match, left: Player, right: Player): Match {
  while (!m.over) {
    left(m, 0);
    right(m, 1);
    m.step();
  }
  return m;
}
