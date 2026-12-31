import type { Match, Side } from '../sim/match.ts';
import { COUNTRY, other } from './look.ts';

/**
 * What television says about it. Every line is a template that either country
 * can be the subject of, and both draw from the same list, so the game cannot
 * have a favorite. The butt of the joke is a ministry, a general or a
 * studio, never the people on the hill.
 */
export const LINES = {
  opening: [
    'Live from the {place}: {us} and {them} open talks. The talks are mostly leaning.',
    'Both governments confirm the {place} is worthless and theirs.',
    'Weapons are banned under the treaty. The mallets are described as furniture.',
  ],
  gain: [
    '{us} ministry: the new gravel has always been ours, since just now.',
    '{us} general raises a cup of tea to the bravery of others.',
    '{us} parliament votes to name the new meter after the finance minister.',
    'A ribbon is being cut on the {us} side. The ribbon is the border.',
    '{us} state television interrupts the weather to show the same shove again.',
  ],
  loss: [
    '{us} general: we are advancing toward our own kitchens.',
    '{us} ministry denies losing ground. It says the ground was reassigned.',
    '{us} general describes the fall back as a very fast parade.',
    'New {us} maps are ready. The old {us} maps are also correct.',
    '{us} minister of posts asks everyone to stop moving the posts.',
  ],
  fall: [
    '{us} ministry: our man did not fall. He inspected the slope.',
    'Slow motion replay after the break. Then the same replay from below.',
    '{us} general has asked gravity for an apology.',
    'Ratings are up. The man on screen is on his way down.',
    '{us} ministry: that was a stick, not a weapon. It was on a walk.',
    'Both generals agree the mallet is a purely defensive cushion.',
    '{us} ministry: the pony acted alone.',
    'The thrower is agricultural, says {us}. It is sowing gravel.',
    '{us} embassy returns a stone and asks for the receipt.',
  ],
  hats: [
    '{us} hat ministry insists there is no hat shortage.',
    'Hats in the mud now outnumber reasons for being in it.',
  ],
  hut: [
    '{us} ministry: it is not a hut. It is a roof that happens to have walls.',
    '{us} has put up a temporary hut. The last temporary hut has a post office.',
    '{us} general opens a hut. The ribbon was longer than the hut.',
  ],
  down: [
    '{us} ministry: the hut was never there, and we demand it back.',
    '{us} hut withdrawn for repairs. The repairs are being carried off by {them}.',
  ],
  spill: [
    '{us} general learns that there is no tea. An emergency session begins.',
    '{us} ministry of tea describes the tea on the road as forward deployed.',
  ],
  tea: [
    '{us} ministry flies in tea. The biscuits are under review.',
    '{us} minister has seen the pictures and sends tea and his regards.',
  ],
  band: [
    'A {us} marching band is on its way. It only knows one tune.',
    '{us} ministry sends a band. Sulking is suspended for the length of it.',
  ],
  holiday: [
    '{us} declares a national holiday. {them} says it was about to.',
    'It is a holiday. Both armies are swapping sweets until further notice.',
  ],
  quiet: [
    'Our border expert: it is a very nice pebble.',
    '{us} general promotes a pony. It outranks him in every photograph.',
    'Nothing is happening. We will stay with it.',
    'Both generals agree that the other general started it.',
  ],
} as const;

type Topic = keyof typeof LINES;
/** Long enough to read twice. */
const HOLD = 7;

export class News {
  private readonly match: Match;
  private readonly used = new Map<string, number>();
  private nextAt = 2.5;
  private mark = 0;
  /** The last thing worth a report that was not a fall. */
  private story: [Topic, Side] | null = null;
  private falls: [number, number] = [0, 0];
  private hats: [number, number] = [0, 0];

  constructor(match: Match) { this.match = match; }

  /** A new line, or null to leave the old one up. */
  update(): string | null {
    const m = this.match;
    for (const e of m.events) {
      if (e.kind === 'hut') this.story = [e.up ? 'hut' : 'down', e.side];
      else if (e.kind === 'spill') this.story ??= ['spill', e.side];
      // A favor is news at once.
      else if (e.kind === 'favor') { this.nextAt = m.time + HOLD; return this.pick(e.favor, e.side); }
    }
    if (m.time < this.nextAt || m.over) return null;
    this.nextAt = m.time + HOLD;
    const moved = m.gained - this.mark;
    this.mark = m.gained;
    const fell = ([0, 1] as const).map((s) => m.cost[s].falls - this.falls[s]) as [number, number];
    const lost = ([0, 1] as const).map((s) => m.cost[s].hats - this.hats[s]) as [number, number];
    this.falls = [m.cost[0].falls, m.cost[1].falls];
    if (m.time < 9) return this.pick('opening', 0);
    if (Math.abs(moved) > 0.35) {
      // Winner and loser take turns at the microphone.
      const winner: Side = moved > 0 ? 0 : 1;
      return Math.random() < 0.5 ? this.pick('gain', winner) : this.pick('loss', other(winner));
    }
    const story = this.story;
    this.story = null;
    if (story) return this.pick(...story);
    if (lost[0] + lost[1] > 14) {
      this.hats = [m.cost[0].hats, m.cost[1].hats];
      return this.pick('hats', lost[0] >= lost[1] ? 0 : 1);
    }
    if (fell[0] + fell[1] > 2) return this.pick('fall', fell[0] >= fell[1] ? 0 : 1);
    return this.pick('quiet', Math.random() < 0.5 ? 0 : 1);
  }

  /** The line heard least so far, so nothing repeats while others wait. */
  private pick(topic: Topic, side: Side): string {
    const pool = [...LINES[topic]].sort((a, b) =>
      (this.used.get(a) ?? 0) - (this.used.get(b) ?? 0) || Math.random() - 0.5);
    const line = pool[0]!;
    this.used.set(line, (this.used.get(line) ?? 0) + 1);
    return fill(line, side, place(this.match));
  }
}

const place = (m: Match): string => (m.supply ? 'valley' : m.terrain.ice ? 'lake' : 'hill');

export const fill = (line: string, side: Side, where = 'hill'): string =>
  line.replaceAll('{us}', COUNTRY[side]).replaceAll('{them}', COUNTRY[other(side)]).replaceAll('{place}', where);

/** Both governments always win. Only the reason changes. */
export function statement(match: Match, side: Side): string {
  const g = side === 0 ? match.gained : -match.gained;
  if (match.winner === null) return `Victory. The ${place(match)} is exactly where we wanted it.`;
  if (g > 0) return `Victory. We have taken ${g.toFixed(1)} meters of gravel and will take questions tomorrow.`;
  return `Victory. The enemy is now ${(-g).toFixed(1)} meters further from his own kitchen.`;
}
