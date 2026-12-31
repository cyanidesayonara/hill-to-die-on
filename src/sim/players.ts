import type { Arm, Match, Side, Squad } from './match.ts';
import { FIELD_Z, POST_LIMIT, REAR_X, SACK_REACH, SACK_SIZE, SQUADS } from './tuning.ts';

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
  shield: { pole: 1, sling: 1, mallet: -1, pony: -0.5 },
  pole: { mallet: 1, shield: -1, sling: 1, pony: 1 },
  mallet: { shield: 1, pole: -1, sling: 1, pony: -0.5 },
  sling: { shield: -1, mallet: 0.5, pole: 0.5, pony: -1 },
  pony: { pole: -1, sling: 1, mallet: 0.5, shield: 0.5, thrower: 1 },
  thrower: { pony: -1 },
};

/** Meters a crew likes to throw from. */
const THROW_FROM = 16;

/** Go near enough to throw at a squad, and stay there. */
function serve(m: Match, s: Squad, foe: Squad): void {
  const d = Math.hypot(foe.mx - s.mx, foe.mz - s.mz) || 1;
  if (s.aim !== foe.id) m.command(s.side, { squads: [s.id], kind: 'aim', at: foe.id });
  if (d > SACK_REACH - 1) {
    m.command(s.side, {
      squads: [s.id], kind: 'go', fx: foe.mx - s.mx, fz: foe.mz - s.mz,
      x: foe.mx - ((foe.mx - s.mx) / d) * THROW_FROM, z: s.mz,
    });
  } else if (s.order !== 'hold') m.command(s.side, { squads: [s.id], kind: 'hold' });
}

/** Shove toward a point a little behind an opposing squad. */
export function shoveAt(m: Match, s: Squad, foe: Squad): void {
  const d = Math.hypot(foe.mx - s.mx, foe.mz - s.mz) || 1;
  if (s.machine) { serve(m, s, foe); return; }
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

const onward = (parade: boolean): Player => every(1, (m, side) => {
  for (const s of m.squads[side]) {
    if (parade && s.arm === 'pony') continue;
    const foe = nearestFoe(m, s);
    if (foe && s.up > 0) shoveAt(m, s, foe.squad);
  }
});

/** Shove at whoever is nearest and never think of anything else. */
export const charge = (): Player => onward(false);
/** The same, with the riders kept back for the parade. */
export const parade = (): Player => onward(true);

/** Walk up to the line and dig in there for the whole match. */
export const brace = (): Player => every(1, (m, side) => {
  const home = side === 0 ? -1 : 1;
  for (const s of line(m.squads[side])) {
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
export const lane = (id: number): number => FIELD_Z * (((id < SQUADS ? id : 1 + (id % 2)) + 0.5) / SQUADS);

/** The squads that stand in the line. Riders and the thrower have their own
 *  way of doing things, see rides() and crew(). */
export const line = (squads: Squad[]): Squad[] => squads.filter((s) => s.arm !== 'pony' && s.arm !== 'thrower');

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

/** Seconds riders stay in a crowd. After that a pony is only in the way. */
const STAY = 2.5;
/** Meters they back off for another run, and seconds they may take over it. */
const AWAY = 5;
const TURN = 2.5;
/** Up and down count this much more than along: ponies dislike rock. */
const UPHILL = 2.5;
/** Meters that a good matchup, or a squad busy with somebody, is worth. */
const GOOD = 4;
const BUSY = 3;
const WINDED = 0.2;

/**
 * How riders fight: gallop into whoever is near, busy and not a pole, back off
 * and do it again. Poles that are looking are ridden around.
 */
export function rides(): (m: Match, s: Squad) => void {
  let since = -1;
  let turn = -1;
  return (m, s) => {
    if (s.up === 0) return;
    const home = s.side === 0 ? -1 : 1;
    if (s.contact && since < 0) since = m.time;
    if (!s.contact && m.time > turn) since = -1;
    if (m.time < turn) return;
    if ((s.contact && m.time - since > STAY) || s.stamina < WINDED) {
      turn = m.time + TURN;
      since = -1;
      m.command(s.side, { squads: [s.id], kind: 'go', x: s.mx + home * AWAY, z: s.mz });
      return;
    }
    let best: Squad | null = null;
    let least = Infinity;
    for (const o of m.squads[s.side === 0 ? 1 : 0]) {
      if (o.up === 0) continue;
      const cost = Math.hypot(o.mx - s.mx, (o.mz - s.mz) * UPHILL) - (o.contact ? BUSY : 0) - (MATCHUP.pony[o.arm] ?? 0) * GOOD;
      if (cost < least) { least = cost; best = o; }
    }
    if (!best) return;
    const dx = best.mx - s.mx;
    const dz = best.mz - s.mz;
    const d = Math.hypot(dx, dz) || 1;
    const looking = -(dx * best.fx + dz * best.fz) / d > 0.5;
    if (!s.contact && looking && d < 7 && (best.arm === 'pole' || best.order === 'brace')) {
      const side = best.mz > FIELD_Z / 2 ? -1 : 1;
      m.command(s.side, { squads: [s.id], kind: 'go', x: best.mx - best.fx * 2, z: best.mz + side * 5 });
      return;
    }
    shoveAt(m, s, best);
  };
}

/** How a crew fights: throw at whoever is worth a sack, step up when nobody is
 *  near enough and get out of the way when somebody comes to complain. */
export function crew(m: Match, s: Squad): void {
  const near = s.up > 0 ? nearestFoe(m, s) : null;
  if (!near) return;
  const home = s.side === 0 ? -1 : 1;
  if (s.aim !== null) m.command(s.side, { squads: [s.id], kind: 'aim', at: null });
  if (near.d < 5 && Math.abs(s.mx) < REAR_X + 2) {
    m.command(s.side, { squads: [s.id], kind: 'go', x: home * (REAR_X + 3), z: s.mz, fx: -home, fz: 0 });
  } else if (near.d > SACK_REACH - 2) {
    m.command(s.side, { squads: [s.id], kind: 'go', x: s.mx - home * 5, z: s.mz, fx: -home, fz: 0 });
  } else if (s.order !== 'hold' && !s.target) m.command(s.side, { squads: [s.id], kind: 'hold' });
}

/** Is a sack on its way to where this squad stands? Everyone can see that. */
export const underSack = (m: Match, s: Squad): boolean =>
  m.stones.some((o) => o.sack && Math.hypot(o.x - s.mx, o.z - s.mz) < SACK_SIZE + 0.5);
/** Meters to step aside for it. */
const ASIDE = 3.5;

/** Out from under a sack: along the ledge, or into them if they are holding
 *  on to us. Digging in is the one thing not to do. */
function duck(m: Match, s: Squad, foe: Squad): void {
  if (s.contact) { shoveAt(m, s, foe); return; }
  const ahead = Math.sign(s.fx) || 1;
  m.command(s.side, { squads: [s.id], kind: 'go', x: s.mx + ahead * ASIDE, z: s.mz, fx: s.fx, fz: s.fz });
}

/** Seconds a squad needs to walk to the crest. */
const OPENING = 5;
/** Meters the plan goes out of its way for a better match. */
const TASTE = 2;

/**
 * Everyone walks to the crest along the ledge they start on. Climbing a face
 * to fight on the next ledge up was the best opening on the old, gentle hill.
 * Here it beat a charge 37 to 11, and this beat it 49 to 1. Slingers stay behind.
 */
function ownLedge(m: Match, side: Side): void {
  const home = side === 0 ? -1 : 1;
  for (const s of line(m.squads[side])) {
    m.command(side, { squads: [s.id], kind: 'go', x: home * (s.arm === 'sling' ? 6 : 0.5), z: s.z, fx: -home, fz: 0 });
  }
}

/** Stamina under which a squad with nobody close stands and rests. */
const TIRED = 0.35;
/** Dig in against a push until the other side is this much more tired, then
 *  shove. It was the best thing the plan knew, 29 to 0 against the plan without
 *  it, until there were throwers. Now it is 27 to 28. */
const PATIENCE = 0.2;
/** Meters that leaving a squad without an opponent is worth. More than half
 *  the hill, so it only happens when there are not enough opponents. */
const NOBODY = 20;

const apart = (s: Squad, o: Squad): number => Math.hypot(o.mx - s.mx, o.mz - s.mz);

/**
 * Who takes whom, so that the four matches together are the best ones. When
 * every squad chose for itself, three of them chose the same opponent, and
 * the plan beat a charge 37 to 18 on the hill. Paired up it was 57 to 2.
 */
export function pairs(m: Match, side: Side, taste = TASTE, away: (s: Squad, o: Squad) => number = apart): Map<Squad, Squad> {
  const mine = line(m.squads[side]).filter((s) => s.up > 0);
  const foes = m.squads[side === 0 ? 1 : 0].filter((o) => o.up > 0);
  const now = new Map<Squad, Squad>();
  let best = new Map<Squad, Squad>();
  let least = Infinity;
  const taken = new Set<Squad>();
  const costs = new Map(mine.map((s) => [s, new Map(foes.map((o) => [o, away(s, o) - (MATCHUP[s.arm][o.arm] ?? 0) * taste]))]));
  // Every way to do it. Four squads and six opponents make about a thousand.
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
      next(i + 1, cost + costs.get(s)!.get(o)!);
      taken.delete(o);
      now.delete(s);
    }
    next(i + 1, cost + NOBODY);
  };
  next(0, 0);
  return best;
}

/**
 * The simple plan: everyone stays on their ledge, then give every squad an opponent of
 * its own, dig in until that one is tired and then shove, catch breath when
 * nobody is close and walk the border forward where nobody is in the way.
 * Without patience it shoves at once, a slow thinker gives orders less often
 * and one who never looks up is still there when the sack lands.
 */
export const plan = (patience = PATIENCE, think = 0.5, looksUp = true): Player => {
  let opened = false;
  const riders = rides();
  return every(think, (m, side) => {
    if (!opened) { opened = true; ownLedge(m, side); }
    if (m.time < OPENING) return;
    const match = pairs(m, side);
    for (const s of m.squads[side]) {
      if (s.up === 0) continue;
      if (s.arm === 'pony') { riders(m, s); continue; }
      if (s.machine) { crew(m, s); continue; }
      const given = match.get(s);
      const foe = given ? { squad: given, d: Math.hypot(given.mx - s.mx, given.mz - s.mz) } : nearestFoe(m, s);
      if (!foe) continue;
      const order = (kind: 'brace' | 'hold') => {
        if (s.order !== kind) m.command(side, { squads: [s.id], kind });
      };
      if (looksUp && underSack(m, s)) { duck(m, s, foe.squad); continue; }
      if (foe.d > 6 && s.stamina < TIRED) { order('hold'); continue; }
      if (s.arm !== 'sling' && !business(m, s)) { stroll(m, s); continue; }
      const patient = s.contact && s.arm !== 'sling' && foe.squad.order === 'push'
        && foe.squad.stamina > s.stamina - patience;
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

/** Share of a side sitting in the mud that is worth a band, and how much breath
 *  the rest may have left before somebody rings about tea. */
const EMPTY_LINE = 0.3;
const OUT_OF_BREATH = 0.38;
/** Worse off than the other side by this much, and it is time for a holiday. */
const WORSE = 0.22;
/** Seconds before the end after which nothing is worth saving up for. */
const LAST_CALL = 25;

/** Rings the ministry when there is a reason to. */
export function asks(m: Match, side: Side): void {
  const { show } = m;
  if (!show?.ready(side) || m.holiday > 0) return;
  const all = [0, 0];
  const up = [0, 0];
  const breath = [0, 0];
  for (const f of m.fighters) {
    all[f.side]!++;
    if (f.state === 'up') { up[f.side]!++; breath[f.side]! += f.stamina; }
  }
  const them = side === 0 ? 1 : 0;
  const fresh = (s: Side) => breath[s]! / Math.max(1, up[s]!);
  const strong = (s: Side) => breath[s]! / all[s]!;
  const late = m.seconds - m.time < LAST_CALL;
  const favor = m.band[side] <= 0 && 1 - up[side]! / all[side]! > (late ? EMPTY_LINE / 2 : EMPTY_LINE) ? 'band'
    : fresh(side) < OUT_OF_BREATH || (late && fresh(side) < 0.7) ? 'tea'
      : strong(side) < strong(them) - WORSE ? 'holiday' : null;
  if (favor && show.can(side, favor)) m.command(side, { squads: [], kind: 'favor', favor });
}

/** The same general, with a telephone and a television. */
export const viewer = (general: Player): Player => {
  const ring = every(1.5, asks);
  return (m, side) => { general(m, side); ring(m, side); };
};
