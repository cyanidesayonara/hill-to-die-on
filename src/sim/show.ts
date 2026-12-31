import type { Match, Side } from './match.ts';
import { makeRng, type Rng } from './rng.ts';
import * as T from './tuning.ts';
import { PASSES } from './valley.ts';

/**
 * tea: everyone who stands gets their breath back.
 * band: a marching band plays, and everyone who sulks comes back at a trot.
 * holiday: nobody shoves, throws or moves a post for a while, on either side.
 */
export type Favor = 'tea' | 'band' | 'holiday';
export const FAVORS: readonly Favor[] = ['tea', 'band', 'holiday'];

/**
 * Television. One crew films one place at a time, says beforehand where it
 * goes next, and pays the most to whoever looks worst. A ministry with
 * enough sympathy does its general a favor. That is the way back for a side
 * that is losing, and the reason to fight where the camera is.
 */
export class Show {
  /** Where the crew is filming, and where it goes next. */
  at: { x: number; z: number };
  next: { x: number; z: number };
  /** Seconds until it goes there. */
  left: number;
  /** What each side has saved up. One favor costs 1. */
  readonly footage: [number, number] = [0, 0];
  readonly used: [Record<Favor, number>, Record<Favor, number>] = [{ tea: 0, band: 0, holiday: 0 }, { tea: 0, band: 0, holiday: 0 }];
  /** Falls in the frame. */
  readonly filmed: [number, number] = [0, 0];
  private readonly match: Match;
  private readonly rng: Rng;
  private z: number;
  private then: number;

  constructor(match: Match, seed: number) {
    this.match = match;
    // Its own dice, or a match with a crew would be another match.
    this.rng = makeRng(seed ^ 0x7e1e);
    this.left = this.stay;
    this.z = this.place(-99);
    this.then = this.place(this.z);
    this.at = { x: 0, z: this.z };
    this.next = { x: 0, z: this.then };
  }

  /** Somewhere along the border, not where they have just been. */
  private place(not: number): number {
    const { depth, kind } = this.match.terrain;
    // Between the passes of the valley there is only rock.
    if (kind === 'valley') {
      const others = PASSES.filter((z) => z !== not);
      return others[Math.floor(this.rng() * others.length)]!;
    }
    const room = depth - 2 * T.AIR_EDGE;
    for (;;) {
      const z = T.AIR_EDGE + this.rng() * room;
      if (Math.abs(z - not) > room * T.AIR_ELSEWHERE) return z;
    }
  }

  private get stay(): number { return this.match.terrain.kind === 'valley' ? T.AIR_TIME_VALLEY : T.AIR_TIME; }

  /** Meters from the middle of the picture to its edge. */
  get wide(): number { return this.match.terrain.kind === 'valley' ? T.AIR_WIDE_VALLEY : T.AIR_WIDE; }

  inFrame(x: number, z: number): boolean {
    return Math.abs(x - this.at.x) < this.wide && Math.abs(z - this.at.z) < this.wide;
  }

  step(dt: number): void {
    const { match } = this;
    this.left -= dt;
    if (this.left <= 0) {
      this.left += this.stay;
      this.z = this.then;
      this.then = this.place(this.z);
      match.events.push({ kind: 'air', x: match.borderAt(this.z), z: this.z });
    }
    // The place is on the border, so the frame goes where the border goes.
    Object.assign(this.at, { x: match.borderAt(this.z), z: this.z });
    Object.assign(this.next, { x: match.borderAt(this.then), z: this.then });
    for (const e of match.events) {
      if ((e.kind !== 'topple' && e.kind !== 'faceplant') || !this.inFrame(e.x, e.z)) continue;
      this.filmed[e.side]++;
      const behind = e.side === 0 ? -match.gained : match.gained;
      this.earn(e.side, T.SYMPATHY * (1 + T.PITY * Math.min(T.PITY_MOST, Math.max(0, behind))));
      this.earn(e.side === 0 ? 1 : 0, T.GLORY);
    }
  }

  private earn(side: Side, much: number): void {
    this.footage[side] = Math.min(T.FAVORS_KEPT, this.footage[side] + much);
  }

  /** Enough for a favor? Small change often adds up to exactly one, and then
   *  the order it came in must not decide. */
  ready(side: Side): boolean { return this.footage[side] > 1 - 1e-6; }

  /** Favors are not handed out in the last moments, or a holiday would end
   *  every match, and not two holidays at once. */
  can(side: Side, favor: Favor): boolean {
    if (!this.ready(side) || this.match.over) return false;
    return favor !== 'holiday' || (this.match.holiday <= 0 && this.match.seconds - this.match.time > T.NO_HOLIDAY);
  }

  pay(side: Side, favor: Favor): void {
    this.footage[side] = Math.max(0, this.footage[side] - 1);
    this.used[side][favor]++;
  }
}
