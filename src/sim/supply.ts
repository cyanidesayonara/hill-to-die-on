import type { Match, Side, Squad } from './match.ts';
import * as T from './tuning.ts';
import { along, CAMP, len, ROADS, SITES, type Site } from './valley.ts';

/** A hut, or the place where one could stand. Every fort is officially
 *  temporary. */
export interface Hut {
  site: Site;
  owner: Side | null;
  /** Who is putting one up, and how far they are, 0 to 1. For a hut that
   *  stands, work is how much of it still does. */
  builder: Side | null;
  work: number;
  /** Loads of tea left. One load is a rest for a whole squad, and the keeper
   *  drinks too. Without tea nobody keeps a hut. */
  tea: number;
}

/** Somebody who carries tea up the road and is not part of the war. */
export interface Porter {
  side: Side;
  x: number;
  z: number;
  /** Meters along the road from camp. */
  gone: number;
  hut: number;
  state: 'camp' | 'out' | 'home' | 'fled';
  /** Seconds until the next trip. */
  wait: number;
}

/** Huts, porters and tea. Only the valley has them. */
export class Supply {
  readonly huts: Hut[] = SITES.map((site) => ({ site, owner: null, builder: null, work: 0, tea: 0 }));
  readonly porters: Porter[] = [];
  /** Loads each side had to leave on the road. */
  readonly spilled: [number, number] = [0, 0];
  private readonly match: Match;

  constructor(match: Match) {
    this.match = match;
    for (let i = 0; i < T.PORTERS; i++) {
      for (const side of [0, 1] as const) {
        this.porters.push({ side, x: side === 0 ? -CAMP.x : CAMP.x, z: CAMP.z, gone: 0, hut: -1, state: 'camp', wait: (i + 1) * T.PORTER_REST });
      }
    }
  }

  step(dt: number): void {
    for (const hut of this.huts) this.stand(hut, dt);
    for (const p of this.porters) this.carry(p, dt);
  }

  /** Puts a hut up, or takes it down, depending on who is standing there. */
  private stand(hut: Hut, dt: number): void {
    const { x, z } = hut.site;
    const near = [0, 0];
    for (const f of this.match.fighters) {
      if (f.state === 'up' && Math.abs(f.x - x) < T.HUT_NEAR && Math.abs(f.z - z) < T.HUT_NEAR) near[f.side]!++;
    }
    const alone = near[0]! >= T.HUT_HANDS && near[1] === 0 ? 0 : near[1]! >= T.HUT_HANDS && near[0] === 0 ? 1 : null;
    if (hut.owner !== null) {
      hut.tea = Math.max(0, hut.tea - dt / T.TEA_KEEPS);
      if (alone !== null && alone !== hut.owner) {
        hut.work -= dt / T.HUT_DOWN;
      } else if (hut.tea === 0) hut.work -= dt / T.HUT_COLD;
      else if (near[1 - hut.owner] === 0) hut.work = Math.min(1, hut.work + dt / T.HUT_DOWN);
      if (hut.work <= 0) {
        this.match.events.push({ kind: 'hut', side: hut.owner, up: false, x, z });
        Object.assign(hut, { owner: null, builder: null, work: 0, tea: 0 });
      }
      return;
    }
    if (alone === null) {
      // Nobody there: the wind takes it. Both there: everybody is busy.
      if (near[0] === 0 && near[1] === 0) hut.work = Math.max(0, hut.work - dt / T.HUT_UP);
      return;
    }
    if (hut.builder !== alone) {
      hut.work -= dt / T.HUT_DOWN;
      if (hut.work <= 0) { hut.work = 0; hut.builder = alone; }
      return;
    }
    hut.work += dt / T.HUT_UP;
    if (hut.work < 1) return;
    Object.assign(hut, { owner: alone, work: 1, tea: T.TEA_FIRST });
    this.match.events.push({ kind: 'hut', side: alone, up: true, x, z });
  }

  private carry(p: Porter, dt: number): void {
    if (p.state === 'camp') {
      p.wait -= dt;
      if (p.wait > 0) return;
      p.hut = this.neediest(p.side);
      if (p.hut < 0) { p.wait = 1; return; }
      p.state = 'out';
      p.gone = 0;
    }
    const hut = this.huts[p.hut]!;
    const road = ROADS[hut.site.pass]!;
    if (p.state === 'out') {
      if (hut.owner !== p.side) p.state = 'home';
      else if (p.gone >= hut.site.from[p.side]) {
        hut.tea = Math.min(T.TEA_MOST, hut.tea + 1);
        p.state = 'home';
        this.match.events.push({ kind: 'tea', side: p.side, x: p.x, z: p.z });
      } else if (this.met(p)) {
        p.state = 'fled';
        this.spilled[p.side]++;
        this.match.events.push({ kind: 'spill', side: p.side, x: p.x, z: p.z });
      } else p.gone += T.PORTER_SPEED * dt;
    }
    if (p.state === 'home' || p.state === 'fled') {
      p.gone -= (p.state === 'fled' ? T.PORTER_FLEES : T.PORTER_EMPTY) * dt;
      if (p.gone <= 0) { p.gone = 0; p.state = 'camp'; p.wait = T.PORTER_REST; }
    }
    const at = along(road, p.gone, p.side);
    p.x = at.x;
    p.z = at.z;
  }

  private met(p: Porter): boolean {
    return this.match.fighters.some((f) => f.side !== p.side && f.state === 'up'
      && (f.x - p.x) ** 2 + (f.z - p.z) ** 2 < T.PORTER_SCARED ** 2);
  }

  /** The hut with the least tea, counting what is on its way there. */
  private neediest(side: Side): number {
    let best = -1;
    let least = T.TEA_MOST - 0.5;
    this.huts.forEach((h, i) => {
      if (h.owner !== side) return;
      const coming = this.porters.filter((p) => p.side === side && p.state === 'out' && p.hut === i).length;
      // Of two equal ones the one further up the road: it is needed there.
      const has = h.tea + coming - h.site.from[side] * 0.001 - h.site.z * 0.00001;
      if (has < least) { least = has; best = i; }
    });
    return best;
  }

  /** Where a squad could rest: 'camp', a hut with tea in it, or null. */
  table(s: Squad): 'camp' | Hut | null {
    const home = s.side === 0 ? -CAMP.x : CAMP.x;
    if (len(s.mx - home, s.mz - CAMP.z) < T.CAMP_NEAR) return 'camp';
    let best: Hut | null = null;
    for (const h of this.huts) {
      if (h.owner !== s.side || h.tea <= 0 || len(s.mx - h.site.x, s.mz - h.site.z) > T.TEA_NEAR) continue;
      if (!best || h.tea > best.tea || (h.tea === best.tea && h.site.from[s.side] < best.site.from[s.side])) best = h;
    }
    return best;
  }

  /** Takes the tea for a rest out of the hut. In camp it is free. */
  drink(table: 'camp' | Hut | null, rest: number): void {
    if (table && table !== 'camp') table.tea = Math.max(0, table.tea - (rest * (1 - T.REST_POOR / T.TEA_REST)) / T.TEA_CUPS);
  }

  /** The nearest place of their own to gather at. */
  base(side: Side, x: number, z: number): { x: number; z: number } {
    const home = side === 0 ? -1 : 1;
    let best: { x: number; z: number } = { x: home * CAMP.x, z: CAMP.z };
    let near = len(x - best.x, z - best.z);
    for (const h of this.huts) {
      if (h.owner !== side) continue;
      const d = len(x - h.site.x, z - h.site.z);
      if (d < near) { near = d; best = { x: h.site.x + home * 3, z: h.site.z }; }
    }
    return best;
  }
}
