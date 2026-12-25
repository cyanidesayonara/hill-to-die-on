import type { Match } from '../sim/match.ts';

/** Seconds before the same squad or hut may call again. */
const AGAIN = 12;
/** Seconds a card and the small map keep flashing. */
const FLASH = 4;

export interface Call { x: number; z: number; squad: number | null; until: number }

/**
 * Somebody of ours is in trouble where the player is not looking. In the
 * valley three fights can go on at once, and a squad lost without a word is
 * no fun at all.
 */
export class Alarm {
  /** The last call, for the key that goes there. */
  last: Call | null = null;
  calls: Call[] = [];
  private readonly match: Match;
  private readonly seen: (x: number, z: number) => boolean;
  private readonly fighting: boolean[];
  private readonly shaky: boolean[];
  private readonly quiet = new Map<string, number>();

  constructor(match: Match, seen: (x: number, z: number) => boolean) {
    this.match = match;
    this.seen = seen;
    this.fighting = match.squads[0].map(() => false);
    this.shaky = match.supply ? match.supply.huts.map(() => false) : [];
  }

  /** After a step. True if there is a new call. */
  update(): boolean {
    const { match } = this;
    const before = this.last;
    this.calls = this.calls.filter((c) => c.until > match.time);
    for (const s of match.squads[0]) {
      const now = s.up > 0 && s.contact;
      if (now && !this.fighting[s.id]) this.call(`squad ${s.id}`, s.mx, s.mz, s.id);
      this.fighting[s.id] = now;
    }
    match.supply?.huts.forEach((h, i) => {
      const now = h.owner === 0 && h.work < 0.9;
      if (now && !this.shaky[i]) this.call(`hut ${i}`, h.site.x, h.site.z, null);
      this.shaky[i] = now;
    });
    return this.last !== before;
  }

  private call(who: string, x: number, z: number, squad: number | null): void {
    const { time } = this.match;
    if (time < (this.quiet.get(who) ?? 0) || this.seen(x, z)) return;
    this.quiet.set(who, time + AGAIN);
    this.last = { x, z, squad, until: time + FLASH };
    this.calls.push(this.last);
  }
}
