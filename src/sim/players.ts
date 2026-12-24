import { type Match, type Side, type Squad } from './match.ts';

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

/** Shove toward a point a little behind an opposing squad. */
export function shoveAt(m: Match, s: Squad, foe: Squad): void {
  const d = Math.hypot(foe.mx - s.mx, foe.mz - s.mz) || 1;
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

/**
 * The simple plan: get to the high ground, dig in there while they wear
 * themselves out, shove when they are the more tired ones, and step back to
 * breathe.
 */
export const plan = (): Player => {
  const resting = new Set<number>();
  return every(0.5, (m, side) => {
    for (const s of m.squads[side]) {
      const foe = nearestFoe(m, s);
      if (!foe || s.up === 0) continue;
      const order = (kind: 'brace' | 'hold' | 'fallback') => {
        if (s.order !== kind) m.command(side, { squads: [s.id], kind });
      };
      const spent = foe.d < 6 && foe.squad.stamina < s.stamina - 0.12;
      if (resting.has(s.id)) {
        if (s.stamina > 0.7 || spent) resting.delete(s.id);
        else if (s.contact && s.order !== 'fallback') order('brace');
        else if (s.order !== 'fallback') order('hold');
        continue;
      }
      if (s.stamina < 0.3 && !spent) { resting.add(s.id); order('fallback'); continue; }
      const coming = foe.squad.order === 'push' || foe.squad.order === 'go';
      if (foe.d < 5 && coming && s.stamina < foe.squad.stamina + 0.12 && (s.contact || !below(m, s, foe.squad))) order('brace');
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
