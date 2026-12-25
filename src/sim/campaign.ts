import type { Match, Side, Squad } from './match.ts';
import { below, every, line, MATCHUP, pairs, rides, shoveAt, underSack, type Player } from './players.ts';
import type { Supply } from './supply.ts';
import { SACK_REACH } from './tuning.ts';
import { CAMP, PASSES, ROADS, SITES, walk } from './valley.ts';

/**
 * Computer generals for the valley. They fight like the ones on the mountain
 * and have to decide something first: which pass, which hut and when to rest.
 */
export interface Habits {
  /** Seconds between orders. */
  think: number;
  /** Sends the tired ones to the tea. */
  rests: boolean;
  /** Sends the riders round the back, to the other side's road. */
  raids: boolean;
  /** Waits for company in front of a crowd. Sounds wise and loses 9 to 14. */
  waits: boolean;
}

const CLEVER: Habits = { think: 0.7, rests: true, raids: true, waits: false };

/** Meters on foot at which an opponent is this squad's business. */
const NEAR = 14;
/** How much more tired the other side has to be before digging in stops. */
const PATIENCE = 0.2;
/** Rest below this and come back at that. */
const TIRED = 0.3;
const RESTED = 0.65;
/** Meters a tired squad walks for tea. Further, and the walk costs more than
 *  the tea is worth. */
const FETCH = 30;
/** Riders on a raid leave when somebody is this close. */
const CAUGHT = 8;
/** Meters of detour that taking a hut from the other side is worth, against
 *  putting one up where nobody is. */
const THEIRS = 14;
/** Meters each opposing squad at a site puts us off, beyond our own there. */
const DREAD = 18;
/** Meters a site gets closer for whoever is already on the way to it. */
const LOYAL = 8;
/** Minding a hut that stands is for when nothing else is left to do. Whoever
 *  went back for every threat lost 9 to 13: going forward is the better guard. */
const IDLE = 45;
/** With this many times the people against us nearby, wait for company. */
const CROWD = 1.7;

const route = (s: Squad, o: Squad) => walk(s.mx, s.mz, o.mx, o.mz);

export function campaign(habits: Partial<Habits> = {}): Player {
  const { think, rests, raids, waits } = { ...CLEVER, ...habits };
  const resting = new Set<number>();
  const going = new Map<number, number>();
  const riders = rides();
  return every(think, (m, side) => {
    const supply = m.supply;
    if (!supply) return;
    const home = side === 0 ? -1 : 1;
    const foes = m.squads[side === 0 ? 1 : 0].filter((o) => o.up > 0);
    const match = pairs(m, side, 2, route);
    const free: Squad[] = [];
    for (const s of m.squads[side]) {
      if (s.up === 0) { resting.delete(s.id); going.delete(s.id); continue; }
      const near = foes.map((o) => ({ o, d: route(s, o) })).filter((e) => e.d < NEAR).sort((a, b) => a.d - b.d || b.o.mz - a.o.mz);
      const closest = near[0];
      if (s.machine) {
        if (closest && closest.d < 5) order(m, s, s.mx + home * 8, s.mz, -home);
        else if (foes.some((o) => Math.hypot(o.mx - s.mx, o.mz - s.mz) < SACK_REACH - 1)) { if (s.order !== 'hold') m.command(side, { squads: [s.id], kind: 'hold' }); }
        else follow(m, s, supply);
        continue;
      }
      if (rests && !s.contact && s.stamina < TIRED && tea(s, supply).d < FETCH) resting.add(s.id);
      if (s.stamina > RESTED || s.contact) resting.delete(s.id);
      if (resting.has(s.id) && (!closest || closest.d > 7)) { rest(m, s, supply); continue; }
      if (raids && s.arm === 'pony' && s.stamina > TIRED && !s.contact) { raid(m, s, foes); continue; }
      if (closest && s.arm === 'pony') { riders(m, s); continue; }
      if (closest && !s.contact && closest.d > 5 && waits && crowded(m, s, closest.o, foes)) { rest(m, s, supply, true); continue; }
      if (closest) { fight(m, s, match.get(s) && route(s, match.get(s)!) < NEAR ? match.get(s)! : closest.o); continue; }
      free.push(s);
    }
    assign(m, side, supply, free, foes, going);
  });
}

function order(m: Match, s: Squad, x: number, z: number, fx: number): void {
  if (Math.hypot(s.mx - x, s.mz - z) < 1.6 && s.order === 'hold') return;
  if (s.target && Math.hypot(s.target.x - x, s.target.z - z) < 1) return;
  m.command(s.side, { squads: [s.id], kind: 'go', x, z, fx, fz: 0 });
}

/** Are there many more of them than of us around this opponent? */
function crowded(m: Match, s: Squad, foe: Squad, foes: Squad[]): boolean {
  const count = (list: Squad[]) => list.reduce((n, o) => n + (o.machine || route(o, foe) > NEAR + 4 ? 0 : o.up * (0.4 + o.stamina)), 0);
  return count(foes) > CROWD * count(m.squads[s.side].filter((o) => o.up > 0));
}

/** To the nearest tea of our own, or all the way back to camp. */
function rest(m: Match, s: Squad, supply: Supply, away = false): void {
  const home = s.side === 0 ? -1 : 1;
  if (!away && supply.table(s)) { if (s.order !== 'hold') m.command(s.side, { squads: [s.id], kind: 'hold' }); return; }
  const { x, z } = tea(s, supply);
  order(m, s, x, z, -home);
}

/** The nearest tea of our own and the meters to it. */
function tea(s: Squad, supply: Supply): { x: number; z: number; d: number } {
  const x = s.side === 0 ? -CAMP.x : CAMP.x;
  const best = { x, z: CAMP.z as number, d: walk(s.mx, s.mz, x, CAMP.z) };
  for (const h of supply.huts) {
    if (h.owner !== s.side || h.tea < 0.5) continue;
    const d = walk(s.mx, s.mz, h.site.x, h.site.z);
    // Of two equally near ones the one closer to home, then the higher.
    const nearer = d - best.d || (Math.abs(h.site.x - x) - Math.abs(best.x - x)) || best.z - h.site.z;
    if (nearer < 0) Object.assign(best, { x: h.site.x, z: h.site.z, d });
  }
  return best;
}

/** Riders stand on the other side's road, where porters turn round at the
 *  sight of them, and move on before anybody comes to complain. */
function raid(m: Match, s: Squad, foes: Squad[]): void {
  const home = s.side === 0 ? -1 : 1;
  let best: { x: number; z: number } | null = null;
  let most = -Infinity;
  for (const road of ROADS) {
    for (const p of road.points) {
      const far = p.x * -home;
      if (far < 20 || far > CAMP.x - 5) continue;
      const room = Math.min(20, ...foes.map((o) => (o.machine ? 20 : walk(o.mx, o.mz, p.x, p.z))));
      // All three roads meet near the camp. Whoever stands there cuts them all.
      const worth = room * (room < CAUGHT ? 1 : 2) + far * 0.5 - walk(s.mx, s.mz, p.x, p.z) * 0.3;
      if (worth > most + 1e-6 || (worth > most - 1e-6 && best && p.z > best.z)) { most = worth; best = p; }
    }
  }
  if (best) order(m, s, best.x, best.z, home);
}

/** The thrower goes where most of us are. */
function follow(m: Match, s: Squad, supply: Supply): void {
  const home = s.side === 0 ? -1 : 1;
  const mine = line(m.squads[s.side]).filter((o) => o.up > 0);
  let best = 1;
  let most = -1;
  PASSES.forEach((z, i) => {
    const n = mine.filter((o) => Math.abs(o.mz - z) < 12).length + (i === 1 ? 0.5 : 0);
    if (n > most) { most = n; best = i; }
  });
  const front = supply.huts.filter((h) => h.site.pass === best && h.owner === s.side).map((h) => h.site.x * -home);
  order(m, s, home * Math.max(6, 12 - Math.max(-17, ...front)), PASSES[best]!, -home);
}

/** Straight at whoever is nearest on foot, and a little further for a better
 *  match. */
function seek(m: Match, s: Squad, foes: Squad[], taste = 2): void {
  let best: Squad | null = null;
  let least = Infinity;
  for (const o of foes) {
    const d = route(s, o) - (MATCHUP[s.arm][o.arm] ?? 0) * taste;
    if (d < least - 1e-6 || (d < least + 1e-6 && best && o.mz > best.mz)) { least = d; best = o; }
  }
  if (best) shoveAt(m, s, best);
}

/** One squad for every hut worth having. The best match goes first. */
function assign(m: Match, side: Side, supply: Supply, free: Squad[], foes: Squad[], going: Map<number, number>): void {
  const home = side === 0 ? -1 : 1;
  const mine = m.squads[side].filter((s) => s.up > 0 && !s.machine);
  const left = new Set(free);
  const taken = new Map<number, number>();
  const need: number[] = [];
  const options: { s: Squad; site: number; cost: number }[] = [];
  SITES.forEach((site, i) => {
    const hut = supply.huts[i]!;
    const there = foes.filter((o) => walk(o.mx, o.mz, site.x, site.z) < 12).length;
    const forward = site.x * -home;
    need[i] = Math.max(1, there);
    for (const s of free) {
      const others = mine.filter((o) => o !== s && walk(o.mx, o.mz, site.x, site.z) < 12).length;
      let cost = walk(s.mx, s.mz, site.x, site.z) + Math.max(0, there - others) * DREAD;
      if (hut.owner === side) {
        // Somebody should mind the hut that is furthest forward.
        const further = supply.huts.some((h) => h.owner === side && h.site.pass === site.pass && h.site.x * -home > forward);
        if (further) continue;
        cost += IDLE;
      } else if (hut.owner !== null) cost -= THEIRS;
      // Without our own hut behind it, a hut over there has no road.
      const behind = supply.huts.find((h) => h.site.pass === site.pass && h.site.x === site.x + home * 17);
      if (behind && behind.owner !== side) cost += 20;
      if (going.get(s.id) === i && hut.owner !== side) cost -= LOYAL;
      options.push({ s, site: i, cost });
    }
  });
  // Equal ones happen, as the way is counted in squares of the map. Then the
  // higher, then the one further forward: in the order of the list both
  // countries took the left one, which is home for one and away for the other.
  options.sort((a, b) => Math.round((a.cost - b.cost) * 1e6) || SITES[b.site]!.z - SITES[a.site]!.z
    || (SITES[a.site]!.x - SITES[b.site]!.x) * home || b.s.mz - a.s.mz);
  for (const o of options) {
    if (!left.has(o.s) || (taken.get(o.site) ?? 0) >= need[o.site]!) continue;
    left.delete(o.s);
    taken.set(o.site, (taken.get(o.site) ?? 0) + 1);
    going.set(o.s.id, o.site);
    order(m, o.s, SITES[o.site]!.x, SITES[o.site]!.z, -home);
  }
  for (const s of left) seek(m, s, foes);
}

/** The same rules as on the mountain: out from under the sacks, dig in while
 *  they are fresher, and never from below. */
function fight(m: Match, s: Squad, foe: Squad): void {
  const d = Math.hypot(foe.mx - s.mx, foe.mz - s.mz);
  if (underSack(m, s) && !s.contact) {
    m.command(s.side, { squads: [s.id], kind: 'go', x: s.mx + (Math.sign(s.fx) || 1) * 3.5, z: s.mz, fx: s.fx, fz: s.fz });
    return;
  }
  const patient = s.contact && s.arm !== 'sling' && foe.order === 'push' && foe.stamina > s.stamina - PATIENCE;
  const wrong = (MATCHUP[s.arm][foe.arm] ?? 0) < 0 && foe.order === 'push';
  if (d < 5 && (patient || (wrong && (s.contact || !below(m, s, foe))))) {
    if (s.order !== 'brace') m.command(s.side, { squads: [s.id], kind: 'brace' });
  } else shoveAt(m, s, foe);
}

/** Everybody at whoever is nearest on foot, and no thought of huts or tea. The
 *  riders are for the parade, or the second general is no step up: 47 to 24. */
export const rush = (): Player => every(1, (m, side) => {
  for (const s of m.squads[side]) {
    if (s.up === 0 || s.arm === 'pony') continue;
    seek(m, s, m.squads[side === 0 ? 1 : 0].filter((o) => o.up > 0), 0);
  }
});
