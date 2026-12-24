import type { Match, Side, Squad } from './match.ts';
import { below, business, every, lane, MATCHUP, nearestFoe, shoveAt, stroll, type Player } from './players.ts';
import { makeRng } from './rng.ts';
import { FIELD_X, FIELD_Z } from './tuning.ts';

/** Seconds between looks at the field. A person needs about as long. */
const THINK = 0.7;
/** Meters to the nearest opponent before it dares to rest. */
const PEACE = 6;
/** Rest at this much stamina, come back at that much. */
const TIRED = 0.3;
const RESTED = 0.75;
/** Meters uphill of the other side it tries to arrive. Shoving down is easier. */
const ABOVE = 2.2;
/** Meters on our side of them it walks to. At 2.5 it stopped short of the
 *  crest and gave it away. */
const MEET = 0.5;
/** Closer than this the squads are in each other's faces. */
const CLOSE = 4.2;
/** How much a squad minds leaving its own stretch of the slope. */
const KEEP_LANE = 0.4;
/** Seconds before anyone goes for a walk with the border. */
const OPENING = 4.5;
/** How much fresher it wants to be before it shoves into a shove. */
const EDGE_NEEDED = 0.08;
/** One squad is enough for another, down to this share of its number. */
const ENOUGH = 0.3;
/** Seconds it shoves at a braced squad before it tries something else. */
const STUBBORN = 3;

/**
 * The computer general. Same orders, same rules, same field of view as the
 * player: it reads where squads stand, how tired they look and what they are
 * doing, and it gives orders no faster than a hand on a mouse.
 *
 * Its idea of war: answer the squad that is furthest over the line first,
 * arrive from above, dig in against a fresh shove, shove a tired one, go
 * round a dug-in one, and rest when nobody is close.
 *
 * It pays no attention to what a squad carries when it picks who to fight.
 * That is why it is the first opponent: the second one plays the plan.
 */
export function opponent(seed: number): Player {
  const rng = makeRng(seed ^ 0x51ed);
  const resting = new Set<number>();
  const stuck = new Map<number, number>();
  return every(THINK, (m, side) => {
    const home = side === 0 ? -1 : 1;
    const mine = m.squads[side].filter((s) => s.up > 0);
    const free = new Set(mine);

    for (const s of mine) {
      // Stepping back from someone even more tired only gives them the hill.
      const near = nearestFoe(m, s);
      const spent = near !== null && near.d < CLOSE + 2 && near.squad.stamina < s.stamina - EDGE_NEEDED;
      // Only with nobody close: walk away from a shove and it follows you.
      if (s.stamina < TIRED && !resting.has(s.id) && (!near || near.d > PEACE)) resting.add(s.id);
      if (near && near.d < PEACE) resting.delete(s.id);
      if (!resting.has(s.id)) continue;
      if (s.stamina > RESTED || spent) { resting.delete(s.id); continue; }
      free.delete(s);
      if (s.order === 'fallback') continue;
      if (s.contact) {
        if (s.order !== 'brace') m.command(side, { squads: [s.id], kind: 'brace' });
      } else {
        // Rest behind our own stretch of the line, not where the fight was.
        const z = lane(s.id);
        const x = m.borderAt(z) + home * 6;
        if (!s.target && Math.hypot(s.mx - x, s.mz - z) > 3) {
          m.command(side, { squads: [s.id], kind: 'go', x, z, fx: -home, fz: 0 });
        }
      }
    }

    // Nobody in the way? Then take the border for a walk.
    if (m.time > OPENING) for (const s of free) if (s.arm !== 'sling' && !business(m, s)) { free.delete(s); stroll(m, s); }

    // Who is furthest into our half? They get the nearest squad we have.
    const foes = m.squads[side === 0 ? 1 : 0].filter((o) => o.up > 0);
    const into = (o: Squad) => (o.mx - m.borderAt(o.mz)) * home;
    foes.sort((a, b) => into(b) - into(a) || a.id - b.id);
    let round = 0;
    while (free.size > 0 && foes.length > 0 && round < 2) {
      for (const foe of foes) {
        let best: Squad | null = null;
        let bestD = Infinity;
        for (const s of free) {
          const d = Math.hypot(s.mx - foe.mx, (s.mz - foe.mz) * 1.2) + Math.abs(lane(s.id) - foe.mz) * KEEP_LANE + rng() * 1.5;
          if (d < bestD) { best = s; bestD = d; }
        }
        if (!best) break;
        free.delete(best);
        if (best.arm !== 'sling' && inHand(m, best, foe)) { stroll(m, best); continue; }
        fight(m, side, best, foe, stuck);
      }
      round++;
    }
    // Nobody left to shove: walk the line forward.
    for (const s of free) {
      m.command(side, { squads: [s.id], kind: 'go', x: m.borderAt(s.mz) - home * 5, z: s.mz, fx: -home, fz: 0 });
    }
  });
}

/** Does another squad of ours have that one in hand? Then whoever is still
 *  free takes the border for a walk, and does not make the heap bigger. */
function inHand(m: Match, s: Squad, foe: Squad): boolean {
  return !s.contact && m.squads[s.side].some((o) => o !== s && o.contact && o.up >= foe.up * ENOUGH
    && Math.hypot(o.mx - foe.mx, o.mz - foe.mz) < CLOSE);
}

function fight(m: Match, side: Side, s: Squad, foe: Squad, stuck: Map<number, number>): void {
  const home = side === 0 ? -1 : 1;
  const d = Math.hypot(foe.mx - s.mx, foe.mz - s.mz);
  // Shoving at dug-in heels only wears a squad out. Try it for a moment,
  // then step back, go round and come down on them from the side.
  const ahead = ((s.mx - foe.mx) * foe.fx + (s.mz - foe.mz) * foe.fz) / (d || 1);
  if (foe.order === 'brace' && ahead > 0.5 && foe.stamina > 0.25) {
    if (s.contact) {
      const since = stuck.get(s.id) ?? m.time;
      stuck.set(s.id, since);
      if (m.time - since < STUBBORN) shoveAt(m, s, foe);
      else if (s.order !== 'fallback') m.command(side, { squads: [s.id], kind: 'fallback' });
      return;
    }
    stuck.delete(s.id);
    const over = foe.mz < FIELD_Z - 6 ? 1 : -1;
    m.command(side, { squads: [s.id], kind: 'go', x: foe.mx + home * 1.5, z: foe.mz + over * 4.5, fx: -home * 0.3, fz: -over });
    return;
  }
  stuck.delete(s.id);
  if (s.arm === 'sling' && !s.contact) { shoveAt(m, s, foe); return; }
  if (d > CLOSE + 2.5) {
    // Meet them on our side of where they are, and from above.
    const x = Math.min(FIELD_X - 2, Math.max(2 - FIELD_X, foe.mx + home * MEET));
    const z = Math.min(FIELD_Z - 2, foe.mz + ABOVE);
    m.command(side, { squads: [s.id], kind: 'go', x, z, fx: foe.mx - x, fz: foe.mz - z });
    return;
  }
  const coming = foe.order === 'push' || foe.order === 'go';
  const wrong = (MATCHUP[s.arm][foe.arm] ?? 0) < 0;
  if (d < CLOSE + 1 && coming && wrong && (s.contact || !below(m, s, foe)) && s.stamina < foe.stamina + EDGE_NEEDED) {
    if (s.order !== 'brace') m.command(side, { squads: [s.id], kind: 'brace' });
    return;
  }
  shoveAt(m, s, foe);
}
