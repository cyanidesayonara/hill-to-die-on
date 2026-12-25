/** Milliseconds a frame may take, about 45 a second. Below that dragging a
 *  line starts to feel like asking a ministry. */
const SLOW = 22;
/** Frames in one look, or fewer if they take this many milliseconds, but
 *  never so few that one hiccup decides. */
const LOOK = 90;
const LONG = 2500;
const FEW = 12;
/** Frames to ignore after a change. */
const SETTLE = 8;
/** Longer than this was a hidden tab or a new match, not a slow picture. */
const PAUSE = 250;
/** A change has to win this much, or it was not the picture that was slow. */
const HELPS = 0.9;

/** What is given up, one after the other. Sharpness first: on a small screen
 *  it is missed least, and it costs a phone most. */
export const LEVELS = [
  { sharp: 1, shadows: true }, { sharp: 0.75, shadows: true }, { sharp: 0.75, shadows: false }, { sharp: 0.55, shadows: false },
] as const;

/**
 * Finds out how much this device can draw, by trying. A phone that saves its
 * battery shows 30 frames a second whatever is drawn, so if nothing helped,
 * everything comes back.
 */
export class Quality {
  level = 0;
  private skip = SETTLE;
  private base = 0;
  private done = false;
  private spent = 0;
  private readonly times: number[] = [];

  /** After every frame of a match. True if the level has changed. */
  frame(ms: number): boolean {
    if (this.done || ms > PAUSE) return false;
    if (this.skip > 0) { this.skip--; return false; }
    const n = this.times.push(ms);
    this.spent += ms;
    if (n < FEW || (n < LOOK && this.spent < LONG)) return false;
    const middle = this.times.sort((a, b) => a - b)[n >> 1]!;
    this.times.length = 0;
    this.spent = 0;
    if (middle <= SLOW) return false;
    if (this.level === 0) this.base = middle;
    if (this.level < LEVELS.length - 1) this.level++;
    else {
      this.done = true;
      if (middle < this.base * HELPS) return false;
      this.level = 0;
    }
    this.skip = SETTLE;
    return true;
  }
}
