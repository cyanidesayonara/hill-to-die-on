import { rush } from '../sim/campaign.ts';
import { HILL_GENERALS } from '../sim/generals.ts';
import type { Arm, Match, Side } from '../sim/match.ts';
import { every, MATCHUP, parade, shoveAt, viewer, type Player } from '../sim/players.ts';
import type { TerrainKind } from '../sim/terrain.ts';

/** What a lesson can see of the player. */
export interface Pupil {
  match: Match;
  selected: ReadonlySet<number>;
  /** The opposing squad each squad was sent after. */
  chase: ReadonlyMap<number, number>;
  /** Seconds this lesson has been up. */
  since: number;
  /** Seconds that holds() was true, less half of those that it was not. */
  held: number;
}

export type Foe = 'wait' | 'rest' | 'come';
export interface Lesson {
  /** One text, or one for a mouse and one for fingers. */
  say: string | { mouse: string; touch: string };
  /** Learned? Checked every step. */
  done: (p: Pupil) => boolean;
  /** What has to stay true for a while, for done to look at in held. */
  holds?: (p: Pupil) => boolean;
  /** A part of the page to point at. */
  mark?: string;
  /** A place on the ground to point at. */
  spot?: { x: number; z: number };
  /** The other side and the clock wait until this is learned. */
  waits?: boolean;
  /** What the other side does in the first chapter. */
  foe?: Foe;
  /** Orders that appear with this lesson. Before, there is no button for them. */
  orders?: readonly ('push' | 'hold' | 'brace' | 'fallback')[];
}

export interface Chapter {
  title: string;
  /** One line for the list of chapters: what is new. */
  about: string;
  terrain: TerrainKind;
  arms: readonly Arm[];
  /** Infinity for as long as it takes. */
  seconds: number;
  general: () => Player;
  television: boolean;
  light?: 'dusk' | 'cold';
  lessons: readonly Lesson[];
  /** Over as soon as the last lesson is learned. */
  lesson?: boolean;
}

const mine = (p: Pupil) => p.match.squads[0][0]!;
const sent = (arm: Arm) => (p: Pupil) => p.match.squads[0].some((s) => s.arm === arm && (p.chase.has(s.id) || s.contact)) || p.since > 45;
const read = (seconds: number) => (p: Pupil) => p.since > seconds;
/** Sent after somebody they are good against. */
const matched = (p: Pupil) => [...p.chase].filter(([id, foe]) =>
  (MATCHUP[p.match.squads[0][id]!.arm][p.match.squads[1][foe]!.arm] ?? 0) > 0).length;

/** Seconds. A brace that went well left nobody to shove and the border past
 *  three meters, and the last two lessons were over before anybody saw them. */
const TO_READ = 6;

/** Where the first walk goes. */
const RING = { x: -4, z: 16 };

export const CHAPTERS: readonly Chapter[] = [
  {
    title: 'A Pebble', about: 'One squad. The porter shows you how it goes.',
    terrain: 'meadow', arms: ['shield'], seconds: Infinity, general: () => parade(), television: false, lesson: true,
    lessons: [
      { say: { mouse: 'These eight are yours. Click on them.', touch: 'These eight are yours. Tap them.' }, done: (p) => p.selected.has(0), foe: 'wait', orders: [] },
      { say: { mouse: 'Right click on the ground and they walk there. Try the ring.', touch: 'Put a finger on them and drag it to the ring. They walk there.' }, spot: RING, foe: 'wait', done: (p) => Math.hypot(mine(p).mx - RING.x, mine(p).mz - RING.z) < 2 },
      { say: { mouse: 'Now the others. Right click on one of them, and yours go and shove.', touch: 'Now the others. Drag from your squad onto one of them, and yours go and shove.' }, foe: 'wait', orders: ['push'], holds: (p) => mine(p).contact && mine(p).order === 'push', done: (p) => p.held > 1.5 },
      { say: 'Good. The posts move with whoever stands past them. The bar over a squad is its breath, and shoving uses it up.', foe: 'wait', done: (p) => p.match.gained > 1.6 || mine(p).stamina < 0.3 || p.since > 25 },
      { say: { mouse: 'They have had enough for now. Press W, or the button, and let yours stand and breathe.', touch: 'They have had enough for now. Press Hold and let yours stand and breathe.' }, foe: 'rest', orders: ['push', 'hold'], mark: '#orders button[data-kind=hold]', holds: (p) => mine(p).order === 'hold', done: (p) => (p.held > 3 && mine(p).stamina > 0.75) || p.held > 9 },
      { say: { mouse: 'Here they come. Press E to brace: heels in the ground, and their shove breaks on you.', touch: 'Here they come. Press Brace: heels in the ground, and their shove breaks on you.' }, foe: 'come', orders: ['push', 'hold', 'brace'], mark: '#orders button[data-kind=brace]', holds: (p) => mine(p).order === 'brace' && mine(p).contact, done: (p) => p.held > 3.5 },
      { say: { mouse: 'Look at their bar. Now they are the tired ones. Shove! Q, or right click on them.', touch: 'Look at their bar. Now they are the tired ones. Shove! Press Push, or drag onto them.' }, foe: 'come', orders: ['push', 'hold', 'brace', 'fallback'], mark: '#orders button[data-kind=push]', holds: (p) => mine(p).order === 'push' && mine(p).contact, done: (p) => p.held > 4 || (p.match.squads[1][0]!.up < 4 && p.since > TO_READ) },
      { say: 'That is all there is to it. Shove when you are fresh, dig in when they are, breathe when nobody looks. Three meters of gravel, and you are a hero.', foe: 'come', done: (p) => (p.match.gained > 3 && p.since > TO_READ) || p.since > 40 },
    ],
  },
  {
    title: 'Everybody Brings a Friend', about: 'Shields, poles and mallets: who beats whom.',
    terrain: 'meadow', arms: ['shield', 'pole', 'mallet'], seconds: 150, general: () => parade(), television: false,
    lessons: [
      { say: { mouse: 'Three squads. Click on one and look at the signs over the others: green is a good match for it, red is a bad one.', touch: 'Three squads. Tap one and look at the signs over the others: green is a good match for it, red is a bad one.' }, waits: true, holds: (p) => p.selected.size === 1, done: (p) => p.held > 4 },
      { say: { mouse: 'Send each after somebody it beats. Click a squad, then right click on a green one.', touch: 'Send each after somebody it beats. Drag a squad onto a green one.' }, waits: true, done: (p) => matched(p) >= 2 || p.since > 60 },
      { say: { mouse: 'There they go. A squad out of breath loses to anybody. Hold and rest it, or R to fall back: whoever leaned on you falls on their face.', touch: 'There they go. A squad out of breath loses to anybody. Hold and rest it, or Fall back: whoever leaned on you falls on their face.' }, done: read(13) },
      { say: { mouse: 'Hold the right button and draw a line, and a squad stands along it. Long and thin covers ground. Short and deep shoves harder.', touch: 'Drag on the empty ground to draw a line, and the squad stands along it. Long and thin covers ground. Short and deep shoves harder.' }, done: read(14) },
      { say: { mouse: 'Too fast? P is a pause, and you can give orders in it.', touch: 'Too fast? The clock is a pause button, and you can give orders in a pause.' }, mark: '#clock', done: read(9) },
    ],
  },
  {
    title: 'Stones Are Not Weapons', about: 'The mountain, slings and riders.',
    terrain: 'hill', arms: ['shield', 'pole', 'mallet', 'sling', 'pony'], seconds: 180, general: () => parade(), television: false,
    lessons: [
      { say: { mouse: 'Number 4 throws stones. Right click on somebody and it goes as near as it needs to. It is no good at shoving.', touch: 'Number 4 throws stones. Drag it onto somebody and it goes as near as it needs to. It is no good at shoving.' }, waits: true, mark: '#squads button:nth-child(4)', done: sent('sling') },
      { say: 'Number 5 rides. At a gallop it bowls people over, but not poles, and not anybody who is braced. Send it at somebody who is busy.', waits: true, mark: '#squads button:nth-child(5)', done: sent('pony') },
      { say: 'This is a proper mountain. Gray rock is too steep to push up. The ridge in the middle is the best place to stand: everything is downhill from there.', done: read(12) },
      { say: { mouse: 'The wheel looks closer, the arrow keys look around.', touch: 'Two fingers look closer and around.' }, done: read(8) },
    ],
  },
  {
    title: 'It Is Agricultural', about: 'The machine that throws, and a general who thinks.',
    terrain: 'hill', arms: ['shield', 'pole', 'mallet', 'sling', 'pony', 'thrower'], seconds: 180, general: HILL_GENERALS[1]!, television: false,
    lessons: [
      { say: { mouse: 'Number 6 is the machine. It throws by itself. To choose at whom, click it and right click on somebody.', touch: 'Number 6 is the machine. It throws by itself. To choose at whom, tap it and drag it onto somebody.' }, waits: true, mark: '#squads button:nth-child(6)', done: (p) => p.match.squads[0][5]!.aim !== null || p.chase.has(5) || p.since > 30 },
      { say: 'They have one too. A red ring on the ground is a sack on its way. Step out of it. Your own sacks do not ask who is under them either.', done: read(12) },
      { say: 'This general gives every squad somebody of its own, and rests the tired ones. Do the same, only better.', done: read(9) },
    ],
  },
  {
    title: 'A Temporary Hut', about: 'The valley: huts, porters and tea.',
    terrain: 'valley', arms: ['shield', 'pole', 'mallet', 'sling', 'pony', 'thrower'], seconds: 420, general: () => rush(), television: false,
    lessons: [
      { say: { mouse: 'A whole valley, with three passes. The small map shows all of it: click to look, right click to send.', touch: 'A whole valley, with three passes. The small map shows all of it: touch it to look there. Choose a squad, then touch the ground to send it.' }, waits: true, mark: '#map', done: (p) => p.match.squads[0].some((s) => s.target !== null) },
      { say: 'Stand between four stakes for a while and you have a hut. The border goes round it. They are the small squares on the map.', mark: '#map', done: (p) => p.match.supply!.huts.some((h) => h.owner === 0) || p.since > 100 },
      { say: 'I bring tea along the road, if nobody is standing on it. Near a hut with tea a squad gets its breath back quickly. Anywhere else, hardly at all.', done: read(16) },
      { say: 'They have a road as well. Riders on it, and their porters turn round. I would. I also carry for them.', done: read(12) },
      { say: { mouse: 'A bell and a red ring on the map are somebody in trouble. Space takes you there.', touch: 'A bell and a red ring on the map are somebody in trouble. Touch it to go there.' }, done: read(10) },
    ],
  },
  {
    title: 'Live from the Ice', about: 'A frozen lake, television and favors.',
    terrain: 'lake', arms: ['shield', 'pole', 'mallet', 'sling', 'pony', 'thrower'], seconds: 180, general: () => viewer(HILL_GENERALS[1]!()), television: true, light: 'cold',
    lessons: [
      { say: 'Boots do not hold on ice. They do on the island. Whoever stands there shoves everybody else around.', waits: true, done: read(8) },
      { say: 'The white frame is what the camera sees. Whoever falls in it has the sympathy of the ministry, and most of all when they are losing.', waits: true, done: read(9) },
      { say: { mouse: 'Sympathy fills this bar. A full one is a favor: A is tea for everybody, S a band that fetches the sulkers, D a holiday in which nobody fights.', touch: 'Sympathy fills this bar. A full one is a favor: tea for everybody, a band that fetches the sulkers or a holiday in which nobody fights.' }, mark: '#air', done: (p) => p.match.show!.used[0].tea + p.match.show!.used[0].band + p.match.show!.used[0].holiday > 0 || p.since > 60 },
      { say: 'The gray frame is where the camera goes next. Be there first.', done: read(9) },
    ],
  },
  {
    title: 'The Summit', about: 'The best general there is, and the last of the gravel.',
    terrain: 'hill', arms: ['shield', 'pole', 'mallet', 'sling', 'pony', 'thrower'], seconds: 210, general: HILL_GENERALS[3]!, television: true, light: 'dusk',
    lessons: [
      { say: 'You know everything I know, commander. This one wrote the manual. He digs in against a fresh shove and waits until you are tired. So do not be.', done: read(11) },
    ],
  },
];

/** Sparring for the first chapter: does what the lesson needs and no more. */
export function sparring(what: () => Foe): Player {
  return every(0.5, (m, side: Side) => {
    const s = m.squads[side][0]!;
    const foe = m.squads[side === 0 ? 1 : 0][0]!;
    const home = side === 0 ? -1 : 1;
    if (s.up === 0) return;
    const back = () => {
      // Well away from the others. At a fixed spot they walked straight into
      // whoever had just pushed them there, and nobody ever got to rest.
      const x = home * Math.min(17, Math.max(9, home * foe.mx + 8));
      if (Math.hypot(s.mx - x, s.mz - 14) > 2.5 && (!s.target || Math.abs(s.target.x - x) > 1.5)) m.command(side, { squads: [0], kind: 'go', x, z: 14, fx: -home, fz: 0 });
    };
    switch (what()) {
      case 'wait': if (s.order !== 'hold') m.command(side, { squads: [0], kind: 'hold' }); break;
      case 'rest': back(); break;
      // Not into a squad that is still getting up. That would teach nothing.
      case 'come': if (foe.up >= 6 || (s.contact && foe.up >= 3)) shoveAt(m, s, foe); else back(); break;
    }
  });
}

/** Goes through the lessons of a chapter, one at a time. */
export class Teacher {
  readonly lessons: readonly Lesson[];
  private readonly ends: boolean;
  at = 0;
  private since = 0;
  private held = 0;

  constructor(chapter: Chapter) {
    this.lessons = chapter.lessons;
    this.ends = !!chapter.lesson;
  }

  get lesson(): Lesson | null { return this.lessons[this.at] ?? null; }
  get foe(): Foe { return this.lesson?.foe ?? 'come'; }
  /** Does the other side stand still for now? */
  get waits(): boolean { return !!this.lesson?.waits; }
  /** Orders the player knows by now. */
  get known(): readonly string[] {
    const all = ['push', 'hold', 'brace', 'fallback'];
    if (!this.lessons.some((l) => l.orders)) return all;
    for (let i = Math.min(this.at, this.lessons.length - 1); i >= 0; i--) if (this.lessons[i]!.orders) return this.lessons[i]!.orders!;
    return all;
  }

  /** One step. True when it is time for the next lesson. */
  step(match: Match, selected: ReadonlySet<number>, chase: ReadonlyMap<number, number>, dt: number): boolean {
    const l = this.lesson;
    if (!l) return false;
    this.since += dt;
    const p: Pupil = { match, selected, chase, since: this.since, held: this.held };
    // Slowly back and not to nothing: in a scrum contact flickers, and a lesson
    // that was nearly learned began again and again.
    p.held = this.held = l.holds?.(p) ? this.held + dt : Math.max(0, this.held - dt / 2);
    if (!l.done(p)) return false;
    this.at++;
    this.since = 0;
    this.held = 0;
    if (!this.lesson && this.ends) match.finish();
    return true;
  }
}
