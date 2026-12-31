import { makeRng, type Rng } from './rng.ts';
import { makeTerrain, type Terrain, type TerrainKind } from './terrain.ts';
import { Show, type Favor } from './show.ts';
import { Supply, type Hut } from './supply.ts';
import * as T from './tuning.ts';
import { blocked, footing, toward } from './valley.ts';

/** Side 0 is at home on the left and shoves to the right. Side 1 mirrors it. */
export type Side = 0 | 1;
export type Order = 'go' | 'push' | 'hold' | 'brace' | 'fallback';
/** What a squad carries. */
export type Arm = keyof typeof T.ARMS;
/**
 * up: standing. roll: going down the hill. flat: fell on their face.
 * sulk: sitting it out. back: walking back, out of the fight.
 */
export type State = 'up' | 'roll' | 'flat' | 'sulk' | 'back';

export interface Fighter {
  id: number;
  side: Side;
  squad: number;
  /** Place in the squad: file across, rank from the front. */
  file: number;
  rank: number;
  mass: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** Which way the body points, a unit vector. */
  fx: number;
  fz: number;
  state: State;
  /** Seconds in this state. */
  since: number;
  /** When a sulk or a faceplant ends. */
  until: number;
  stamina: number;
  balance: number;
  /** Weight put on an opponent, 0 to about 1. */
  lean: number;
  /** 0 to 1: how much of the legs is in use. For the picture and for tiring. */
  effort: number;
  /** Push from opponents this step, and who pushed most. */
  pressure: number;
  foe: number;
  hat: boolean;
  arm: Arm;
  /** Seconds into a blow, or -1 when not swinging, and until the next one. */
  swing: number;
  rest: number;
}

/** A stone in the air. */
export interface Stone { side: Side; x0: number; z0: number; x: number; z: number; from: number; at: number; sack: boolean }

/** The thrower. The crew drags it along and has to stand by it to use it. */
export interface Machine { x: number; z: number; /** Seconds of loading done. */ load: number }

export interface Squad {
  side: Side;
  id: number;
  arm: Arm;
  order: Order;
  /** Middle of the front rank. */
  x: number;
  z: number;
  fx: number;
  fz: number;
  /** How many stand side by side. Fewer means deeper. */
  files: number;
  target: { x: number; z: number; fx: number; fz: number } | null;
  /** Means over those standing, refreshed every step. */
  up: number;
  mx: number;
  mz: number;
  stamina: number;
  /** True if anyone in the squad is shoving an opponent. */
  contact: boolean;
  machine: Machine | null;
  /** The squad a thrower was told to throw at, or null for its own choice. */
  aim: number | null;
  /** On a long way with nobody near, they walk as a column, front first. */
  march: boolean;
  /** Nobody from the other side is anywhere near. */
  quiet: boolean;
  /** Meters to the nearest opposing squad, looked up a few times a second. */
  apart: number;
}

export type Command =
  | { squads: number[]; kind: 'go'; x: number; z: number; fx?: number; fz?: number; files?: number }
  | { squads: number[]; kind: 'aim'; at: number | null }
  | { squads: number[]; kind: 'push' | 'hold' | 'brace' | 'fallback' }
  /** Ask the ministry for something. For everybody, so it names no squads. */
  | { squads: []; kind: 'favor'; favor: Favor };

/** Things that happened in a step, for the picture, the sound and the news. */
export type MatchEvent =
  | { kind: 'topple'; id: number; side: Side; x: number; z: number; hat: boolean }
  | { kind: 'faceplant'; id: number; side: Side; x: number; z: number; hat: boolean }
  | { kind: 'sulk' | 'return'; id: number; side: Side }
  | { kind: 'clash'; x: number; z: number }
  /** A blow landed. Blocked means most of it did not get through. */
  | { kind: 'blow'; arm: Arm; id: number; x: number; z: number; blocked: boolean }
  | { kind: 'throw'; id: number; side: Side; x: number; z: number }
  | { kind: 'lob'; side: Side; squad: number; x: number; z: number }
  | { kind: 'crash'; x: number; z: number; hit: number }
  /** A hut went up, or came down. side is whose it is. */
  | { kind: 'hut'; side: Side; up: boolean; x: number; z: number }
  /** Tea arrived at a hut, or was left on the road. */
  | { kind: 'tea' | 'spill'; side: Side; x: number; z: number }
  /** The crew has gone somewhere else. */
  | { kind: 'air'; x: number; z: number }
  | { kind: 'favor'; side: Side; favor: Favor }
  | { kind: 'end' };

export interface Cost {
  falls: number;
  faceplants: number;
  hats: number;
  sulkSeconds: number;
  metersRolled: number;
  longestRoll: number;
}

export interface MatchOptions {
  seed: number;
  terrain?: TerrainKind;
  seconds?: number;
  squadSize?: number;
  /** Squads a side. */
  squads?: number;
  /** What each squad of a side carries. */
  arms?: readonly [readonly Arm[], readonly Arm[]];
  /** Is there a crew, and are there favors? Yes, unless told otherwise. */
  television?: boolean;
}

/** Math.hypot is slow, and browsers may round it differently. The square root
 *  is exact everywhere, so a seed plays the same match in more places. */
const len = (x: number, z: number) => Math.sqrt(x * x + z * z);
/** Of two equally near, the one further up the hill. Never the first in the
 *  list: squads are numbered uphill on one side and downhill on the other. */
const nearer = (d: number, o: Fighter, near: number, best: Fighter | null) =>
  d < near - 1e-6 || (d < near + 1e-6 && best !== null && o.z > best.z);
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const newCost = (): Cost => ({
  falls: 0, faceplants: 0, hats: 0, sulkSeconds: 0, metersRolled: 0, longestRoll: 0,
});

export class Match {
  readonly terrain: Terrain;
  /** How long it lasts. Holidays are added on. */
  seconds: number;
  readonly fighters: Fighter[] = [];
  readonly squads: [Squad[], Squad[]] = [[], []];
  /** Where the border crosses each meter of the slope. Starts at 0. */
  readonly border: Float64Array;
  readonly cost: [Cost, Cost] = [newCost(), newCost()];
  time = 0;
  over = false;
  /** Cleared at the start of every step. */
  events: MatchEvent[] = [];
  stones: Stone[] = [];
  /** Huts and porters, on the map that has them. */
  readonly supply: Supply | null;
  readonly show: Show | null;
  /** Seconds of national holiday left. */
  holiday = 0;
  /** Who asked for it. */
  host: Side = 0;
  /** Seconds each side's marching band still plays. */
  readonly band: [number, number] = [0, 0];

  private readonly rng: Rng;
  private readonly orders: [Side, Command][] = [];
  private readonly ax: Float64Array;
  private readonly az: Float64Array;
  private readonly rolled: Float64Array;
  private readonly bowled: Float64Array;
  private readonly best: Float64Array;
  /** Push from opponents who stand behind each fighter. */
  private readonly behind: Float64Array;
  /** The same, over the last third of a second. */
  private readonly astray: Float64Array;
  private readonly lastFoe: Int32Array;
  /** Blows of this step. Added up first, so both sides strike at once. */
  private readonly hurt: Float64Array;
  private readonly hurtX: Float64Array;
  private readonly hurtZ: Float64Array;
  private readonly spoiled: Uint8Array;
  private readonly pull: Float64Array;
  /** How far each country's huts want every post. */
  private readonly beyond: [Float64Array, Float64Array];
  private readonly old: Float64Array;
  private readonly across: number[];
  private readonly radius: Float64Array;
  private readonly widest: number;
  private readonly wasUp: [number[], number[]] = [[], []];
  private clashed = false;
  /** Where everyone is walking to right now, if the straight way is rock. */
  private readonly via: ({ x: number; z: number } | null)[];
  private readonly squadVia: [({ x: number; z: number } | null)[], ({ x: number; z: number } | null)[]] = [[], []];
  private steps = 0;
  /** Where each squad rests this step, and what share of a proper rest it is. */
  private readonly tables: ['camp' | Hut | null, 'camp' | Hut | null][] = [];
  private readonly rest: [number[], number[]] = [[], []];
  /** When each squad heaves. Drawn from the seed, so that neither side
   *  always heaves first. */
  private readonly beat: [number[], number[]] = [[], []];

  constructor(options: MatchOptions) {
    this.rng = makeRng(options.seed);
    this.terrain = makeTerrain(options.terrain ?? 'hill');
    this.seconds = options.seconds ?? this.terrain.seconds;
    this.border = new Float64Array(this.terrain.depth + 1);
    this.pull = new Float64Array(this.border.length);
    this.beyond = [new Float64Array(this.border.length), new Float64Array(this.border.length)];
    this.old = new Float64Array(this.border.length);
    const squads = options.squads ?? T.RACK.length;
    for (const side of [0, 1] as const) {
      const home = side === 0 ? -1 : 1;
      for (let q = 0; q < squads; q++) {
        const arm = options.arms?.[side][q] ?? T.RACK[q % T.RACK.length]!;
        const size = options.squadSize ?? T.BUILD[arm].size;
        const [x, z] = this.start(home, q, squads);
        const squad: Squad = {
          side, id: q, arm, order: 'hold', x, z, fx: -home, fz: 0,
          files: Math.max(1, Math.ceil(size / 2)), target: null,
          up: size, mx: x, mz: z, stamina: 1, contact: false, aim: null, march: false, quiet: true, apart: Infinity,
          // Not loaded yet, and neither side always throws first.
          machine: arm === 'thrower' ? { x, z, load: this.rng() * T.SACK_EVERY * 0.5 } : null,
        };
        this.squads[side].push(squad);
        for (let i = 0; i < size; i++) {
          const file = i % squad.files;
          const rank = Math.floor(i / squad.files);
          const f: Fighter = {
            id: this.fighters.length, side, squad: q, file, rank,
            mass: (T.MASS_MIN + this.rng() * (T.MASS_MAX - T.MASS_MIN)) * T.BUILD[arm].mass,
            x: 0, z: 0, vx: 0, vz: 0, fx: -home, fz: 0,
            state: 'up', since: 0, until: 0,
            stamina: 1, balance: 1, lean: 0, effort: 0, pressure: 0, foe: -1, hat: true,
            // Not all at once, and not one side before the other.
            arm, swing: -1, rest: this.rng() * T.ARMS[arm].every,
          };
          [f.x, f.z] = this.slot(squad, file, rank);
          f.z = clamp(f.z, T.EDGE, this.terrain.depth - T.EDGE);
          this.fighters.push(f);
        }
        this.wasUp[side].push(size);
        this.squadVia[side].push(null);
        this.rest[side].push(1);
        if (side === 0) this.tables.push([null, null]);
        this.beat[side].push(this.rng());
      }
    }
    this.via = this.fighters.map(() => null);
    this.supply = this.terrain.kind === 'valley' ? new Supply(this) : null;
    this.show = options.television === false ? null : new Show(this, options.seed);
    this.ax = new Float64Array(this.fighters.length);
    this.az = new Float64Array(this.fighters.length);
    this.rolled = new Float64Array(this.fighters.length);
    this.bowled = new Float64Array(this.fighters.length);
    this.best = new Float64Array(this.fighters.length);
    this.behind = new Float64Array(this.fighters.length);
    this.astray = new Float64Array(this.fighters.length);
    this.hurt = new Float64Array(this.fighters.length);
    this.hurtX = new Float64Array(this.fighters.length);
    this.hurtZ = new Float64Array(this.fighters.length);
    this.spoiled = new Uint8Array(this.fighters.length);
    this.lastFoe = new Int32Array(this.fighters.length);
    this.across = this.fighters.map((f) => f.id);
    this.radius = Float64Array.from(this.fighters, (f) => T.BUILD[f.arm].radius);
    this.widest = 2 * Math.max(...this.radius) * T.FOE_REACH;
  }

  /** Average meters the border has moved to the right. Positive is good for side 0. */
  get gained(): number {
    let sum = 0;
    for (const b of this.border) sum += b;
    return sum / this.border.length;
  }

  /** null while it is too close to call, which both governments call a victory. */
  get winner(): Side | null {
    const g = this.gained;
    return Math.abs(g) < T.DRAW_METERS ? null : g > 0 ? 0 : 1;
  }

  /** Border position at any height on the slope. */
  borderAt(z: number): number {
    const p = clamp(z, 0, this.terrain.depth - 0.0001);
    const i = Math.floor(p);
    return this.border[i]! + (this.border[i + 1]! - this.border[i]!) * (p - i);
  }

  /** How hard a squad heaves right now, around 1. */
  heave(side: Side, squad: number): number {
    const phase = this.time / T.HEAVE_PERIOD + this.beat[side][squad]!;
    const s = Math.max(0, Math.sin(phase * Math.PI * 2));
    return T.HEAVE_REST + T.HEAVE_PEAK * s * s;
  }

  /** Orders wait for the next step, so two players who act in the same
   *  instant both decide on what they saw, not on each other's order. */
  command(side: Side, c: Command): void {
    if (!this.over) this.orders.push([side, c]);
  }

  private obey(side: Side, c: Command): void {
    if (c.kind === 'favor') { this.oblige(side, c.favor); return; }
    for (const q of c.squads) {
      const s = this.squads[side][q];
      if (!s) continue;
      if (c.kind === 'aim') { s.aim = c.at; continue; }
      if (c.kind === 'go') this.commandGo(s, c);
      else if (c.kind === 'fallback') {
        // Away from the way they face, but always toward home.
        const home = side === 0 ? -1 : 1;
        let dx = -s.fx;
        let dz = -s.fz;
        if (dx * home < 0.3) { dx = home; dz = 0; }
        s.order = 'fallback';
        s.target = this.inField(s.mx + dx * T.FALLBACK_METERS, s.mz + dz * T.FALLBACK_METERS, s.fx, s.fz);
      } else {
        // The crew has a machine to look after and shoves nobody.
        const kind = s.machine && c.kind === 'push' ? 'hold' : c.kind;
        if (s.order !== kind) this.dress(s);
        s.order = kind;
        s.target = null;
        this.settle(s);
      }
    }
  }

  private oblige(side: Side, favor: Favor): void {
    if (!this.show?.can(side, favor)) return;
    this.show.pay(side, favor);
    if (favor === 'holiday') { this.holiday = T.HOLIDAY; this.host = side; }
    if (favor === 'band') this.band[side] = T.BAND_PLAYS;
    for (const f of this.fighters) {
      if (f.side !== side) continue;
      if (favor === 'tea' && f.state === 'up') f.stamina = Math.min(1, f.stamina + T.FAVOR_TEA);
      if (favor === 'band' && (f.state === 'sulk' || f.state === 'back')) {
        f.until = 0;
        f.stamina = Math.max(f.stamina, T.BAND_STAMINA);
      }
    }
    this.events.push({ kind: 'favor', side, favor });
  }

  private commandGo(s: Squad, c: Extract<Command, { kind: 'go' }>): void {
    let fx = s.fx;
    let fz = s.fz;
    const dx = c.x - s.mx;
    const dz = c.z - s.mz;
    const d = len(dx, dz);
    if (c.fx !== undefined && c.fz !== undefined) {
      const l = len(c.fx, c.fz) || 1;
      fx = c.fx / l;
      fz = c.fz / l;
    } else if (d > 1.5) {
      // Turn the way they are sent, unless that is toward home: then they
      // walk backward and keep their faces to the other side.
      const home = s.side === 0 ? -1 : 1;
      if ((dx / d) * home < 0.35) { fx = dx / d; fz = dz / d; }
    }
    if (c.files !== undefined) s.files = clamp(Math.round(c.files), 1, Math.max(1, s.up || 1));
    s.target = this.inField(c.x, c.z, fx, fz);
    // Told to go somewhere in the middle of a push, they push that way, and
    // a squad that is locked with another one has to wheel round to it.
    if (s.order !== 'push' || c.fx !== undefined) s.order = 'go';
    if (s.order === 'go' && !s.contact && !s.march) { s.fx = fx; s.fz = fz; }
    this.settle(s);
    this.dress(s);
  }

  private inField(x: number, z: number, fx: number, fz: number) {
    const at = {
      x: clamp(x, -this.terrain.half + 1.5, this.terrain.half - 1.5),
      z: clamp(z, 1.5, this.terrain.depth - 1.5),
    };
    return { ...(this.supply ? footing(at.x, at.z) : at), fx, fz };
  }

  private start(home: number, q: number, squads: number): [number, number] {
    const line = q < T.SQUADS;
    if (this.terrain.kind !== 'valley') return [home * (line ? T.START_X : T.REAR_X), this.stretch(q, squads)];
    const { foot, rear, gap } = T.VALLEY_START;
    return line ? [home * foot, this.terrain.depth / 2 + (q - 1.5) * gap] : [home * rear, this.terrain.depth / 2 + (q % 2 ? 1 : -1) * 5];
  }

  /** One step from here to there, along the rock if there is rock. */
  private slide(x: number, z: number, nx: number, nz: number): [number, number] {
    if (!this.supply || !blocked(nx, nz)) return [nx, nz];
    if (!blocked(nx, z)) return [nx, z];
    if (!blocked(x, nz)) return [x, nz];
    return [x, z];
  }

  /** How many walk or stand side by side right now. */
  private abreast(s: Squad): number {
    return s.march ? Math.min(s.files, Math.max(1, Math.floor(T.MARCH_WIDTH / T.BUILD[s.arm].space))) : s.files;
  }

  /** Meters from the middle of a squad to its front rank. */
  private half(s: Squad): number {
    return ((Math.ceil(s.up / this.abreast(s)) - 1) / 2) * T.BUILD[s.arm].space;
  }

  /** From wide to deep and back, when the way is long and nobody is near. */
  private column(s: Squad): void {
    let march = false;
    if (s.target && s.order === 'go' && !s.contact) {
      const more = s.march ? 0 : T.MARCH_SURE;
      const far = this.squadVia[s.side][s.id] !== null || len(s.target.x - s.mx, s.target.z - s.mz) > T.MARCH_FROM + more;
      march = far && s.quiet;
    }
    if (march === s.march) return;
    s.march = march;
    if (!march && s.target) { s.fx = s.target.fx; s.fz = s.target.fz; }
    this.settle(s);
    this.dress(s);
  }

  /** Puts the anchor where the squad really stands. */
  private settle(s: Squad): void {
    if (s.up === 0) return;
    const depth = this.half(s);
    s.x = s.mx + s.fx * depth;
    s.z = s.mz + s.fz * depth;
  }

  private slot(s: Squad, file: number, rank: number): [number, number] {
    const { space } = T.BUILD[s.arm];
    const across = (file - (this.abreast(s) - 1) / 2) * space;
    const back = rank * space;
    // The right-hand side of the way they face is (fz, -fx).
    return [s.x - s.fx * back + s.fz * across, s.z - s.fz * back - s.fx * across];
  }

  /** Gives everyone standing the nearest sensible place, front rank first. */
  private dress(s: Squad): void {
    const men = this.fighters.filter((f) => f.side === s.side && f.squad === s.id && f.state === 'up');
    const wide = this.abreast(s);
    const files = Math.min(wide, Math.max(1, men.length));
    // Whole millimeters, and whoever is further up the hill goes first when
    // two are level. With their numbers to decide, the front man of a column
    // stepped uphill in one country and downhill in the other. On the
    // mountain a charge against itself went 127 to 87. Of two on the very same
    // spot the heavier one goes first, for the same reason.
    const mm = (v: number) => Math.round(v * 1000);
    const ahead = (f: Fighter) => mm(f.x * s.fx + f.z * s.fz);
    const across = (f: Fighter) => mm(f.x * s.fz - f.z * s.fx);
    const uphill = s.fx < 0 ? -1 : 1;
    men.sort((a, b) => ahead(b) - ahead(a) || mm(b.z) - mm(a.z) || b.mass - a.mass);
    for (let r = 0; r * files < men.length; r++) {
      const row = men.slice(r * files, (r + 1) * files).sort((a, b) =>
        across(a) - across(b) || (ahead(b) - ahead(a) || b.mass - a.mass) * uphill);
      // A short last rank stands in the middle.
      const shift = (wide - row.length) / 2;
      row.forEach((f, i) => { f.rank = r; f.file = i + shift; });
    }
  }

  /** Takes in the orders given so far. The next step would do it anyway, but
   *  whoever gives orders while the clock stands wants to see them. */
  hear(): void {
    for (const [side, c] of this.orders) this.obey(side, c);
    this.orders.length = 0;
  }

  step(): void {
    this.events = [];
    if (this.over) return;
    const dt = T.STEP;
    this.steps++;
    this.time += dt;
    this.hear();
    for (const side of [0, 1] as const) this.band[side] = Math.max(0, this.band[side] - dt);
    this.updateSquads();
    this.updateForces(dt);
    this.updateArms(dt);
    if (this.holiday > 0) {
      // Nobody works, and that includes the clock, the porters and the posts.
      this.holiday = Math.max(0, this.holiday - dt);
      this.seconds += dt;
    } else {
      this.supply?.step(dt);
      this.updateBorder(dt);
    }
    this.show?.step(dt);
    if (this.time >= this.seconds) this.finish();
  }

  /** The whistle. Lessons blow it themselves. */
  finish(): void {
    this.over = true;
    this.events.push({ kind: 'end' });
  }

  private updateSquads(): void {
    for (const side of [0, 1] as const) {
      for (const s of this.squads[side]) {
        s.up = 0; s.mx = 0; s.mz = 0; s.stamina = 0; s.contact = false;
      }
    }
    for (const f of this.fighters) {
      if (f.state !== 'up') continue;
      const s = this.squads[f.side][f.squad]!;
      s.up++; s.mx += f.x; s.mz += f.z; s.stamina += f.stamina;
      if (f.pressure > 0.3) s.contact = true;
    }
    for (const side of [0, 1] as const) {
      const home = side === 0 ? -1 : 1;
      for (const s of this.squads[side]) {
        if (s.up === 0) {
          // Everyone is down the hill. They gather at home.
          s.order = 'hold';
          s.target = null;
          if (!this.supply) {
            s.x = home * T.RALLY_X;
            s.z = this.stretch(s.id, this.squads[side].length);
          } else if (this.wasUp[side][s.id] !== 0) Object.assign(s, this.supply.base(side, s.x, s.z));
          s.mx = s.x; s.mz = s.z;
          this.wasUp[side][s.id] = 0;
          continue;
        }
        s.mx /= s.up; s.mz /= s.up; s.stamina /= s.up;
      }
    }
    // Only now, because squads look at where all the others stand.
    for (const side of [0, 1] as const) {
      for (const s of this.squads[side]) {
        if (s.up === 0) continue;
        if (this.steps % T.LOOK_EVERY === 1) {
          const near = T.QUIET + (s.quiet ? 0 : T.MARCH_SURE);
          s.apart = Infinity;
          for (const o of this.squads[side === 0 ? 1 : 0]) if (o.up > 0) s.apart = Math.min(s.apart, len(o.mx - s.mx, o.mz - s.mz));
          s.quiet = s.apart > near;
        }
        if (this.supply) this.lookAhead(this.supply, s);
      }
      for (const s of this.squads[side]) {
        if (s.up === 0) continue;
        if (this.wasUp[side][s.id] !== s.up) {
          this.wasUp[side][s.id] = s.up;
          this.dress(s);
        }
        if (this.holiday <= 0) this.moveAnchor(s);
      }
    }
  }

  /** The way round for a squad, and whether it can rest where it is. */
  private lookAhead(supply: Supply, s: Squad): void {
    const table = supply.table(s);
    this.tables[s.id]![s.side] = table;
    this.rest[s.side][s.id] = table ? T.TEA_REST : T.REST_POOR;
    if (this.steps % T.LOOK_EVERY === 1 || !s.target) {
      this.squadVia[s.side][s.id] = this.next(s);
      this.column(s);
    } else if (s.march && s.contact) this.column(s);
  }

  /** The next corner on the way of a squad. Its middle does the looking, so a
   *  corner the front has reached is behind it. Without that, a long column
   *  waited at the corner for its own tail. */
  private next(s: Squad): { x: number; z: number } | null {
    const to = s.target;
    if (!to) return null;
    const reached = this.half(s) + T.CORNER;
    let via = this.around(s.side, s.mx, s.mz, to.x, to.z);
    for (let k = 0; via && k < 4 && len(via.x - s.mx, via.z - s.mz) < reached; k++) via = this.around(s.side, via.x, via.z, to.x, to.z);
    return via;
  }

  private around(side: Side, x: number, z: number, tx: number, tz: number): { x: number; z: number } | null {
    const p = toward(x, z, tx, tz, side === 0 ? -1 : 1);
    return p.x === tx && p.z === tz ? null : p;
  }

  /** The height on the slope that a squad calls its own. */
  private stretch(id: number, squads: number): number {
    const n = Math.min(squads, T.SQUADS);
    return this.terrain.depth * (((id < n ? id : 1 + ((id - n) % 2)) + 0.5) / n) * 0.86 + 2.4;
  }

  /** Turns the whole squad toward a direction, no faster than people can. */
  private wheel(s: Squad, x: number, z: number): void {
    const most = (s.contact ? T.WHEEL_LOCKED : T.WHEEL) * T.STEP;
    const cross = s.fx * z - s.fz * x;
    const dot = s.fx * x + s.fz * z;
    // Small steps, so the angle and its sine are the same thing. Straight
    // behind has no short way round, so both countries turn uphill.
    const way = Math.abs(cross) > 1e-6 ? cross : s.fx;
    const turn = dot < 0 ? (way < 0 ? -most : most) : clamp(cross, -most, most);
    const fx = s.fx - s.fz * turn;
    const fz = s.fz + s.fx * turn;
    const l = len(fx, fz);
    s.fx = fx / l;
    s.fz = fz / l;
  }

  /** Moves the anchor of a shoving squad aside, away from its own friends. */
  private makeRoom(s: Squad): void {
    if (!s.contact && s.order !== 'push') return;
    let aside = 0;
    for (const o of this.squads[s.side]) {
      if (o === s || o.up === 0) continue;
      const dx = s.mx - o.mx;
      const dz = s.mz - o.mz;
      const d = len(dx, dz);
      if (d >= T.ROOM) continue;
      const across = dx * s.fz - dz * s.fx;
      // One right behind the other: the squad from further up goes up.
      const way = Math.abs(across) > 0.3 ? Math.sign(across) : Math.sign((o.id - s.id) * s.fx) || 1;
      aside += way * (T.ROOM - d) * T.ROOM_PULL;
    }
    aside = clamp(aside, -T.ROOM_MOST, T.ROOM_MOST);
    s.x = clamp(s.x + s.fz * aside, -this.terrain.half + 1.5, this.terrain.half - 1.5);
    s.z = clamp(s.z - s.fx * aside, 1.5, this.terrain.depth - 1.5);
  }

  private moveAnchor(s: Squad): void {
    const { speed } = T.BUILD[s.arm];
    const depth = this.half(s);
    const cx = s.mx + s.fx * depth;
    const cz = s.mz + s.fz * depth;

    if (s.target) {
      const via = this.squadVia[s.side][s.id];
      const dx = (via ?? s.target).x - cx;
      const dz = (via ?? s.target).z - cz;
      const d = len(dx, dz) || 0.001;
      if (d < 0.4 && !via) {
        s.x = s.target.x; s.z = s.target.z;
        s.fx = s.target.fx; s.fz = s.target.fz;
        s.target = null;
        s.order = 'hold';
        return;
      }
      if ((s.order === 'push' || s.march) && d > 1) this.wheel(s, dx / d, dz / d);
      // Worked out from where the squad stands and nothing else. When each
      // new order restarted the march, clicking often made a squad slow.
      const lead = Math.min(d, speed > 1 ? 1.5 * speed : 1.5);
      s.x = cx + (dx / d) * lead;
      s.z = cz + (dz / d) * lead;
      if (s.contact || d > T.ROOM_AS_TOLD) this.makeRoom(s);
      return;
    }
    if (s.order === 'push') {
      const ahead = speed > 1 && !s.contact ? 2.4 : 0.9;
      s.x = clamp(cx + s.fx * ahead, -this.terrain.half + 1.5, this.terrain.half - 1.5);
      s.z = clamp(cz + s.fz * ahead, 1.5, this.terrain.depth - 1.5);
      this.makeRoom(s);
      return;
    }
    // Shoved well off their place, they stand where they are now. Without
    // this a squad told to hold would keep walking back in, which is a push.
    const off = len(s.x - cx, s.z - cz);
    if (off > 0.7) {
      const pull = (off - 0.7) / off;
      s.x += (cx - s.x) * pull;
      s.z += (cz - s.z) * pull;
    }
  }

  private topple(f: Fighter, dx: number, dz: number, kind: 'roll' | 'flat'): void {
    const d = len(dx, dz) || 1;
    const kick = kind === 'roll' ? T.TOPPLE_KICK : 1.4;
    f.vx += (dx / d) * kick;
    f.vz += (dz / d) * kick;
    f.state = kind;
    f.since = 0;
    f.lean = 0;
    f.effort = 0;
    f.balance = 0;
    f.swing = -1;
    this.rolled[f.id] = 0;
    const cost = this.cost[f.side];
    if (kind === 'roll') cost.falls++;
    else { cost.faceplants++; f.until = T.FACEPLANT_TIME; }
    if (f.hat) cost.hats++;
    this.events.push({
      kind: kind === 'roll' ? 'topple' : 'faceplant',
      id: f.id, side: f.side, x: f.x, z: f.z, hat: f.hat,
    });
    f.hat = false;
  }

  private updateForces(dt: number): void {
    const men = this.fighters;
    const n = men.length;
    const { ax, az } = this;
    ax.fill(0);
    az.fill(0);
    const { bowled, best, lastFoe } = this;
    bowled.fill(0);
    best.fill(0);
    for (let i = 0; i < n; i++) this.astray[i]! += (this.behind[i]! - this.astray[i]!) * 0.05;
    this.behind.fill(0);
    for (let i = 0; i < n; i++) {
      const f = men[i]!;
      lastFoe[i] = f.foe;
      f.foe = -1;
      f.pressure = 0;
    }

    // Bodies against bodies. This is where "how many stand behind you" comes
    // from: nothing counts ranks, the push simply travels through the crowd.
    // Sorted across the field first, so only neighbors are compared.
    const row = this.across;
    for (let k = 1; k < n; k++) {
      const id = row[k]!;
      const x = men[id]!.x;
      let at = k - 1;
      while (at >= 0 && men[row[at]!]!.x > x) { row[at + 1] = row[at]!; at--; }
      row[at + 1] = id;
    }
    const { radius, widest } = this;
    for (let k = 0; k < n; k++) {
      const i = row[k]!;
      const a = men[i]!;
      for (let l = k + 1; l < n; l++) {
        const j = row[l]!;
        const b = men[j]!;
        const dx = b.x - a.x;
        if (dx >= widest) break;
        const dz = b.z - a.z;
        const foes = a.side !== b.side;
        const reach = (radius[i]! + radius[j]!) * (foes && a.state === 'up' && b.state === 'up' ? T.FOE_REACH : 1);
        const d2 = dx * dx + dz * dz;
        if (d2 >= reach * reach) continue;
        const d = Math.sqrt(d2) || 0.001;
        // Two on the very same spot part up and down the hill, the heavier one
        // up. When they parted left and right, the left one always went left.
        let nx = d > 0.001 ? dx / d : 0;
        let nz = d > 0.001 ? dz / d : a.mass > b.mass ? -1 : 1;
        const back = a.state === 'back' || b.state === 'back';
        const soft = back ? (foes ? T.WALKBACK_SOFT : T.PASSING_SOFT)
          : a.state === 'roll' || b.state === 'roll' ? T.ROLL_SOFT
            : this.passing(a, b, foes) ? T.PASSING_SOFT : 1;
        if (foes && a.state === 'up' && b.state === 'up') {
          const p = this.squads[a.side][a.squad]!;
          const q = this.squads[b.side][b.squad]!;
          const l = len(p.fx - q.fx, p.fz - q.fz);
          const lx = l > 0 ? (p.fx - q.fx) / l : 0;
          const lz = l > 0 ? (p.fz - q.fz) / l : 0;
          // Fades to nothing for two who have already slipped past each other:
          // turned around, the push would drag them back through one another
          // and throw them down the hill.
          const keep = -(p.fx * q.fx + p.fz * q.fz) * Math.max(0, nx * lx + nz * lz) * T.LINE_KEEPING;
          if (keep > 0) {
            nx += (lx - nx) * keep;
            nz += (lz - nz) * keep;
            const u = len(nx, nz);
            nx /= u; nz /= u;
          }
        }
        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const closing = -(rvx * nx + rvz * nz);
        // Two who were passing can be inside each other when the shoving
        // starts. The whole spring at once threw them apart.
        const spring = Math.min(T.CONTACT_K * (reach - d), T.PACKED);
        const push = Math.max(0, soft * (spring + T.CONTACT_DAMP * closing));
        ax[i]! -= push * nx; az[i]! -= push * nz;
        ax[j]! += push * nx; az[j]! += push * nz;

        if (foes && a.state === 'up' && b.state === 'up') {
          const tx = rvx + closing * nx;
          const tz = rvz + closing * nz;
          const slip = len(tx, tz);
          if (slip > 0.001) {
            const grab = Math.min(T.GRAPPLE * push, 8 * slip) / slip;
            ax[i]! += grab * tx; az[i]! += grab * tz;
            ax[j]! -= grab * tx; az[j]! -= grab * tz;
          }
          a.pressure += push; b.pressure += push;
          const p = this.squads[a.side][a.squad]!;
          const q = this.squads[b.side][b.squad]!;
          this.behind[i]! += push * Math.max(0, -(dx * p.fx + dz * p.fz) / d);
          this.behind[j]! += push * Math.max(0, (dx * q.fx + dz * q.fz) / d);
          if (push > best[i]!) { best[i] = push; a.foe = j; }
          if (push > best[j]!) { best[j] = push; b.foe = i; }
          if (!this.clashed) {
            this.clashed = true;
            this.events.push({ kind: 'clash', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
          }
        }
        if (foes && closing > T.GALLOP && a.state === 'up' && b.state === 'up') {
          if (a.arm === 'pony') this.trample(a, b, closing, dx / d, dz / d);
          if (b.arm === 'pony') this.trample(b, a, closing, -dx / d, -dz / d);
        }
        if (closing > T.BOWL_FROM) {
          if (a.state === 'roll' && b.state === 'up') bowled[j]! += closing;
          if (b.state === 'roll' && a.state === 'up') bowled[i]! += closing;
        }
      }
    }

    for (let i = 0; i < n; i++) {
      const f = men[i]!;
      f.since += dt;
      const [gx, gz] = this.terrain.grade(f.x, f.z);
      if (f.state === 'up') this.stand(f, ax[i]! / f.mass, az[i]! / f.mass, gx, gz, bowled[i]!, lastFoe[i]!, dt);
      else this.fallen(f, ax[i]! / f.mass, az[i]! / f.mass, gx, gz, dt);
    }
    for (const f of men) {
      if (this.supply && blocked(f.x + f.vx * dt, f.z + f.vz * dt)) {
        const [x, z] = this.slide(f.x, f.z, f.x + f.vx * dt, f.z + f.vz * dt);
        if (x === f.x) f.vx = 0;
        if (z === f.z) f.vz = 0;
      }
      f.x += f.vx * dt;
      f.z += f.vz * dt;
      const lx = this.terrain.half - T.EDGE;
      const hz = this.terrain.depth - T.EDGE;
      if (f.x < -lx) { f.x = -lx; f.vx = Math.max(0, f.vx); }
      if (f.x > lx) { f.x = lx; f.vx = Math.min(0, f.vx); }
      if (f.z < T.EDGE) { f.z = T.EDGE; f.vz = Math.max(0, f.vz); }
      if (f.z > hz) { f.z = hz; f.vz = Math.min(0, f.vz); }
    }
  }

  /** Do these two let each other through? Opponents if both want to be
   *  elsewhere. Friends if one of them is on the march, who also steps over
   *  people who sit. Never on the mountain: squads that may stand in one spot
   *  did, and the best general went from 57 to 5 down to 32 to 25. */
  private passing(a: Fighter, b: Fighter, foes: boolean): boolean {
    const p = this.squads[a.side][a.squad]!;
    const q = this.squads[b.side][b.squad]!;
    const leaves = (s: Squad) => s.order === 'go' || s.order === 'fallback';
    if (a.state !== 'up') return b.state === 'up' && q.march;
    if (b.state !== 'up') return p.march;
    if (foes) return leaves(p) && leaves(q);
    return p.march || q.march;
  }

  /** A pony at a gallop, (nx, nz) the way it runs into somebody. */
  private trample(rider: Fighter, o: Fighter, closing: number, nx: number, nz: number): void {
    const met = -(nx * o.fx + nz * o.fz) > 0.4 && (o.arm === 'pole' || this.squads[o.side][o.squad]!.order === 'brace');
    this.bowled[o.id]! += closing * T.TRAMPLE * (met ? T.TRAMPLE_BRACED : 1);
    if (met) this.bowled[rider.id]! += closing * T.THROWN_OFF * (o.arm === 'pole' ? T.THROWN_OFF_POLE : 1);
  }

  /** Where to go for a place that may be on the other side of a rock. */
  private lost(f: Fighter, x: number, z: number): [number, number] {
    if (this.steps % T.LOOK_EVERY === 1) this.via[f.id] = this.around(f.side, f.x, f.z, x, z);
    const via = this.via[f.id];
    return via ? [via.x, via.z] : [x, z];
  }

  /** One standing fighter. (cx, cz) is what everyone else does to them. */
  private stand(
    f: Fighter, cx: number, cz: number, gx: number, gz: number,
    bowled: number, lastFoe: number, dt: number,
  ): void {
    const s = this.squads[f.side][f.squad]!;
    const order = this.holiday > 0 ? 'hold' : s.order;

    // Where the legs want to go.
    let [sx, sz] = this.slot(s, f.file, f.rank);
    if (this.supply) [sx, sz] = this.lost(f, sx, sz);
    let wx = (sx - f.x) * 2.2;
    let wz = (sz - f.z) * 2.2;
    let top: number = T.SPEED[order] * T.BUILD[f.arm].speed;
    // A crowd that shoves another crowd moves in lurches, not at a walk.
    if (order === 'push' && s.contact) top = T.SHOVE_SPEED * this.heave(f.side, f.squad);
    if (order === 'push' && f.foe >= 0) {
      // Square up to the opponent instead of slipping past.
      const o = this.fighters[f.foe]!;
      const d = len(o.x - f.x, o.z - f.z) || 1;
      const ahead = ((o.x - f.x) * s.fx + (o.z - f.z) * s.fz) / d;
      const out = (f.x - sx) * s.fx + (f.z - sz) * s.fz;
      // Out in front alone is where lines come apart. The anchor of a push
      // is 0.9 ahead of the squad, so this is measured from there.
      if (ahead > 0.3 && out < T.AHEAD - 0.9) {
        wx = (s.fx * 0.75 + ((o.x - f.x) / d) * 0.25) * top;
        wz = (s.fz * 0.75 + ((o.z - f.z) / d) * 0.25) * top;
      }
    }
    if (this.astray[f.id]! > T.WRONG_SIDE * f.mass) {
      // Behind the wrong line. Back to their own, whatever the order was.
      top = T.SPEED.go;
      wx = -s.fx * top;
      wz = -s.fz * top;
    }
    const steep = len(gx, gz);
    if (f.arm === 'pony') top *= clamp(1 - (steep - T.PONY_FINE) * T.PONY_ROCK, T.PONY_LEAST, 1);
    let w = len(wx, wz);
    if (w > 0.001) {
      const climb = (wx * gx + wz * gz) / w;
      top = Math.max(s.quiet && order === 'go' ? T.CRAWL : 0, top * (0.6 + 0.4 * f.stamina) * clamp(1 - T.CLIMB_SLOW * climb, 0.4, 1.25));
    }
    if (w > top) { wx *= top / w; wz *= top / w; w = top; }

    // Turning takes time, which is what makes a flank a flank.
    let tx = s.fx;
    let tz = s.fz;
    if (order === 'go' && f.foe < 0 && w > 0.8) { tx = wx / w; tz = wz / w; }
    const turn = order === 'brace' ? 0.6 : 3;
    f.fx += clamp(tx - f.fx, -1, 1) * turn * dt;
    f.fz += clamp(tz - f.fz, -1, 1) * turn * dt;
    const fl = len(f.fx, f.fz) || 1;
    f.fx /= fl; f.fz /= fl;

    // What the legs have.
    const pushed = len(cx, cz);
    const facing = pushed > 0.01 ? -(cx * f.fx + cz * f.fz) / pushed : 1;
    const legs = T.LEGS * T.ARMS[f.arm].legs;
    let share: number = T.EFFORT[order];
    if (order === 'brace') share = T.BRACE_SIDE + (share - T.BRACE_SIDE) * clamp(facing * 1.4, 0, 1);
    if (order === 'push') share *= this.heave(f.side, f.squad);
    const ice = this.terrain.ice?.(f.x, f.z) ?? 0;
    const footing = (1 - ice * (1 - T.ICE_GRIP)) / Math.sqrt(1 + steep * steep * 2);
    const steady = legs * (order === 'push' ? T.EFFORT.push : share) * footing * (T.TIRED_LEGS + (1 - T.TIRED_LEGS) * f.stamina);
    let cap = legs * share * footing * (T.TIRED_LEGS + (1 - T.TIRED_LEGS) * f.stamina);
    // Nobody slides off a mountain without help.
    if (f.pressure === 0) cap = Math.max(cap, steep * T.SLOPE_PULL * T.SURE_FOOTED);

    // The legs carry the fighter first and push with what is left, so
    // whoever is overpowered goes where they are shoved. If the slope and the
    // crowd were simply added up, every fight slid to the foot of the hill.
    // What is left is more downhill and less uphill: the most force t along a
    // direction with |t * direction + slope| still within the legs.
    let lx = (wx - f.vx) / T.LEG_LAG - cx;
    let lz = (wz - f.vz) / T.LEG_LAG - cz;
    const need = len(lx, lz);
    const reach = this.legsLeft(cap, lx, lz, need, gx, gz);
    if (need > reach) { lx *= reach / need; lz *= reach / need; }
    f.vx += (cx + lx) * dt;
    f.vz += (cz + lz) * dt;

    // Tiring. Standing still on a slope is not work, pushing on it is.
    const work = (Math.min(need, reach) / reach) * (cap / legs);
    const climbing = Math.max(0, f.vx * gx + f.vz * gz);
    f.effort += (clamp(work, 0, 1.3) - f.effort) * Math.min(1, dt * 6);
    if (f.effort < T.REST_BELOW && climbing < 0.15) {
      const gain = T.REST * (1 - f.effort / T.REST_BELOW) * dt * (this.holiday > 0 ? (this.host === f.side ? T.HOLIDAY_REST : T.HOLIDAY_SURPRISE) : this.rest[f.side][f.squad]!);
      // Nobody drinks who is not tired.
      if (this.supply && this.holiday <= 0) this.supply.drink(this.tables[f.squad]![f.side], Math.min(1 - f.stamina, gain));
      f.stamina += gain;
    }
    f.stamina -= f.effort * f.effort * T.TIRE_WORK * (order === 'brace' ? T.BRACE_TIRE : 1) * dt;
    f.stamina -= climbing * T.TIRE_CLIMB * dt;
    f.stamina = clamp(f.stamina, 0, 1);

    // Balance goes when the push is more than the legs can answer.
    const answer = this.legsLeft(steady, -cx, -cz, pushed, gx, gz);
    const strain = Math.max(pushed, (T.SQUEEZE * f.pressure) / f.mass) / answer;
    // Boots sliding the wrong way are the other half of falling over.
    const slide = pushed > 1 ? Math.max(0, ((f.vx - wx) * cx + (f.vz - wz) * cz) / pushed) : 0;
    const over = Math.max(0, strain - T.BALANCE_FROM) + slide * T.SLIDE_TOPPLE;
    if (over > 0.08 && f.pressure > 0.2 && this.holiday <= 0) {
      const down = (cx * -gx + cz * -gz) / (pushed || 1);
      const slope = clamp(1 + down * (T.DOWNHILL_TOPPLE - 1) * 4, 0.6, T.DOWNHILL_TOPPLE);
      const flank = 1 + (T.FLANK - 1) * clamp(0.5 - facing, 0, 1);
      f.balance -= T.BALANCE_DRAIN * Math.min(over, 2) * slope * flank * dt;
    } else {
      f.balance = Math.min(1, f.balance + T.BALANCE_BACK * dt);
    }
    if (this.holiday <= 0) f.balance -= Math.min(this.behind[f.id]! / f.mass, T.LEGS) * T.BEHIND_TOPPLE * dt;
    if (bowled > 0) f.balance -= (bowled * T.BOWL * dt * T.LEGS * 6) / steady;

    // Leaning on somebody who steps away.
    const leaning = order === 'push' ? clamp(f.pressure / T.LEGS, 0, 1.2) : 0;
    if (f.lean > T.LEAN_TO_FALL && f.pressure < 0.3 && lastFoe >= 0) {
      const o = this.fighters[lastFoe]!;
      if (o.state === 'up' && this.squads[o.side][o.squad]!.order === 'fallback') {
        const down = -(f.fx * gx + f.fz * gz);
        this.topple(f, f.fx, f.fz, down > 0.15 ? 'roll' : 'flat');
        return;
      }
    }
    f.lean += (leaning - f.lean) * Math.min(1, dt * 4);

    if (f.balance <= 0) this.topple(f, cx - 3 * gx, cz - 3 * gz, 'roll');
  }

  /** Force the legs have to spare in a direction, after carrying the fighter. */
  private legsLeft(cap: number, dx: number, dz: number, d: number, gx: number, gz: number): number {
    if (d < 0.001) return cap;
    const along = -(dx * gx + dz * gz) * T.SLOPE_PULL / d;
    const slope2 = (gx * gx + gz * gz) * T.SLOPE_PULL * T.SLOPE_PULL;
    return along + Math.sqrt(Math.max(0.2, cap * cap - slope2 + along * along));
  }

  /** Everyone who is not standing in the line. */
  private fallen(f: Fighter, cx: number, cz: number, gx: number, gz: number, dt: number): void {
    const speed = len(f.vx, f.vz);
    const cost = this.cost[f.side];
    if (f.state === 'roll') {
      f.vx += (cx - T.ROLL_PULL * gx) * dt;
      f.vz += (cz - T.ROLL_PULL * gz) * dt;
      const v = len(f.vx, f.vz) || 1;
      const drag = T.ROLL_DRAG * (1 - (this.terrain.ice?.(f.x, f.z) ?? 0) * (1 - T.ICE_DRAG));
      const slower = Math.min(T.ROLL_MAX_SPEED, Math.max(0, v - drag * dt)) / v;
      f.vx *= slower; f.vz *= slower;
      this.rolled[f.id]! += speed * dt;
      cost.metersRolled += speed * dt;
      cost.longestRoll = Math.max(cost.longestRoll, this.rolled[f.id]!);
      if ((f.since > T.ROLL_MIN_TIME && speed < T.ROLL_STOP_SPEED) || f.since > T.ROLL_MAX_TIME) {
        f.state = 'sulk';
        f.since = 0;
        f.until = T.SULK_MIN + this.rng() * (T.SULK_MAX - T.SULK_MIN);
        if (this.band[f.side] > 0) f.until = 0;
        this.events.push({ kind: 'sulk', id: f.id, side: f.side });
      }
      return;
    }
    if (f.state === 'back') {
      this.walkBack(f, cx, cz, gx, gz, dt);
      return;
    }
    // Sitting or lying: only friction, and the crowd can slide them along.
    const grip = 5;
    f.vx += cx * dt; f.vz += cz * dt;
    const v = len(f.vx, f.vz);
    const keep = v > 0 ? Math.max(0, v - grip * dt) / v : 0;
    f.vx *= keep; f.vz *= keep;
    if (f.state === 'sulk') cost.sulkSeconds += dt;
    if (f.since < f.until) return;
    if (f.state === 'sulk') {
      f.state = 'back';
      f.stamina = Math.max(f.stamina, this.band[f.side] > 0 ? T.BAND_STAMINA : T.SULK_STAMINA);
      this.events.push({ kind: 'return', id: f.id, side: f.side });
    } else {
      f.state = 'up';
      f.balance = 0.6;
    }
    f.since = 0;
  }

  private walkBack(f: Fighter, cx: number, cz: number, gx: number, gz: number, dt: number): void {
    const s = this.squads[f.side][f.squad]!;
    const back = Math.ceil(Math.max(1, s.up) / this.abreast(s)) * T.BUILD[s.arm].space + 0.4;
    let tx = clamp(s.x - s.fx * back, -this.terrain.half + 1, this.terrain.half - 1);
    let tz = clamp(s.z - s.fz * back, 1, this.terrain.depth - 1);
    // Behind a squad with its back to a rock is inside the rock.
    if (this.supply) ({ x: tx, z: tz } = footing(tx, tz));
    const left = len(tx - f.x, tz - f.z);
    if (this.supply) [tx, tz] = this.lost(f, tx, tz);
    const dx = tx - f.x;
    const dz = tz - f.z;
    const d = len(dx, dz) || 0.001;
    const climb = (dx * gx + dz * gz) / d;
    const speed = T.WALKBACK_SPEED * (this.band[f.side] > 0 ? T.BAND_TROT : 1) * clamp(1 - T.CLIMB_SLOW * climb, 0.4, 1.2);
    f.vx += ((dx / d) * speed - f.vx) * Math.min(1, dt * 6) + cx * dt;
    f.vz += ((dz / d) * speed - f.vz) * Math.min(1, dt * 6) + cz * dt;
    f.fx = f.vx; f.fz = f.vz;
    const l = len(f.fx, f.fz) || 1;
    f.fx /= l; f.fz /= l;
    f.effort = 0.2;
    if (left < 1.3 || f.since > T.WALKBACK_MAX_TIME) {
      f.state = 'up';
      f.since = 0;
      f.balance = 1;
      f.fx = s.fx; f.fz = s.fz;
    }
  }

  private updateArms(dt: number): void {
    const { hurt, hurtX, hurtZ, fighters: men } = this;
    hurt.fill(0); hurtX.fill(0); hurtZ.fill(0);
    this.spoiled.fill(0);
    let any = false;
    for (const f of men) {
      const w = T.ARMS[f.arm];
      if (w.every === 0) continue;
      f.rest -= dt;
      if (f.state !== 'up' || this.holiday > 0) { f.swing = -1; continue; }
      if (f.swing >= 0) {
        f.swing += dt;
        if (f.swing < w.windup) continue;
        f.swing = -1;
        f.rest = w.every * (0.85 + this.rng() * 0.3) * (this.squads[f.side][f.squad]!.order === 'brace' ? T.BRACED_BLOWS : 1);
        if (f.arm === 'sling') this.throwStone(f);
        else if (this.strike(f)) any = true;
        f.stamina = Math.max(0, f.stamina - w.cost);
        continue;
      }
      if (f.rest > 0) continue;
      const order = this.squads[f.side][f.squad]!.order;
      // Hands are for balance when walking.
      const ready = order !== 'go' && order !== 'fallback' && f.stamina > 0.08
        && (f.arm === 'sling' ? order !== 'push' && this.mark(f, 0) !== null : this.within(f) !== null);
      if (ready) f.swing = 0;
      else f.rest = 0.15;
    }
    if (this.holiday <= 0) for (const side of [0, 1] as const) for (const s of this.squads[side]) if (s.machine) this.work(s, s.machine, dt);
    for (let i = this.stones.length - 1; i >= 0; i--) {
      const s = this.stones[i]!;
      if (this.time < s.at) continue;
      this.stones.splice(i, 1);
      if (s.sack) { this.crash(s); any = true; continue; }
      let hit: Fighter | null = null;
      let near = T.STONE_SIZE;
      for (const o of men) {
        const d = len(o.x - s.x, o.z - s.z);
        if (o.side !== s.side && o.state === 'up' && nearer(d, o, near, hit)) { hit = o; near = d; }
      }
      if (!hit) continue;
      this.land(hit, 'sling', s.x - s.x0, s.z - s.z0, 1);
      any = true;
    }
    if (!any) return;
    for (let i = 0; i < men.length; i++) {
      const f = men[i]!;
      if (this.spoiled[i] && f.swing >= 0) { f.swing = -1; f.rest = T.ARMS[f.arm].every * 0.5; }
      if (hurt[i] === 0 || f.state !== 'up') continue;
      f.vx += hurtX[i]!; f.vz += hurtZ[i]!;
      f.balance -= hurt[i]!;
      if (f.balance <= 0) this.topple(f, hurtX[i]!, hurtZ[i]!, 'roll');
    }
  }

  /** The nearest opponent a pole or a mallet can reach, in front only. */
  private within(f: Fighter): Fighter | null {
    let best: Fighter | null = null;
    let near: number = T.ARMS[f.arm].reach;
    for (const o of this.fighters) {
      if (o.side === f.side || o.state !== 'up') continue;
      const dx = o.x - f.x;
      const dz = o.z - f.z;
      if (Math.abs(dx) > near || Math.abs(dz) > near) continue;
      const d = len(dx, dz);
      if (nearer(d, o, near, best) && dx * f.fx + dz * f.fz > 0.4 * d) { best = o; near = d; }
    }
    return best;
  }

  /** Someone for a slinger to aim at, or null if there is nobody or no peace.
   *  Pick 0 is the nearest. */
  private mark(f: Fighter, pick: number): Fighter | null {
    const seen: [number, Fighter][] = [];
    for (const o of this.fighters) {
      if (o.side === f.side || o.state !== 'up') continue;
      const d = len(o.x - f.x, o.z - f.z);
      if (d < T.SLING_CROWDED) return null;
      if (d < T.ARMS.sling.reach) seen.push([d, o]);
    }
    if (seen.length === 0) return null;
    seen.sort((a, b) => Math.round((a[0] - b[0]) * 1000) || b[1].z - a[1].z);
    // One of the nearest few, or eight stones land on the same hat.
    return seen[Math.min(seen.length - 1, Math.floor(pick * 8))]![1];
  }

  private throwStone(f: Fighter): void {
    const o = this.mark(f, this.rng());
    if (!o) return;
    const time = 0.35 + len(o.x - f.x, o.z - f.z) / T.STONE_SPEED;
    const off = () => (this.rng() + this.rng() - 1) * T.SLING_SPREAD;
    this.stones.push({
      side: f.side, x0: f.x, z0: f.z, x: o.x + o.vx * time + off(), z: o.z + o.vz * time + off(),
      from: this.time, at: this.time + time, sack: false,
    });
    this.events.push({ kind: 'throw', id: f.id, side: f.side, x: f.x, z: f.z });
  }

  /** The crew drags the machine along, loads it and lets go. */
  private work(s: Squad, machine: Machine, dt: number): void {
    if (s.up === 0) return;
    const dx = s.mx - machine.x;
    const dz = s.mz - machine.z;
    const d = len(dx, dz);
    if (d > T.SACK_LEFT) {
      // It was left on the hill. They fetch it before anything else.
      if (!s.target || len(s.target.x - machine.x, s.target.z - machine.z) > 0.5) {
        s.order = 'hold';
        this.commandGo(s, { squads: [s.id], kind: 'go', x: machine.x, z: machine.z });
      }
      return;
    }
    if (d > 0.05) {
      const step = Math.min(d, T.DRAG_SPEED * dt);
      [machine.x, machine.z] = this.slide(machine.x, machine.z, machine.x + (dx / d) * step, machine.z + (dz / d) * step);
    }
    if (d > T.SACK_HANDS || s.contact || s.order === 'go' || s.order === 'fallback') return;
    machine.load = Math.min(T.SACK_EVERY, machine.load + (dt * s.up) / T.BUILD.thrower.size);
    if (machine.load < T.SACK_EVERY) return;
    const spot = this.sight(s, machine);
    if (!spot) return;
    machine.load = 0;
    const off = () => (this.rng() + this.rng() - 1) * T.SACK_SPREAD;
    const time = 0.8 + len(spot.x - machine.x, spot.z - machine.z) / T.SACK_SPEED;
    this.stones.push({
      side: s.side, x0: machine.x, z0: machine.z, x: spot.x + off(), z: spot.z + off(),
      from: this.time, at: this.time + time, sack: true,
    });
    this.events.push({ kind: 'lob', side: s.side, squad: s.id, x: machine.x, z: machine.z });
  }

  /** Where a sack would do most, or null if it would do more harm than good. */
  private sight(s: Squad, machine: Machine): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null;
    let most = 0;
    for (const o of this.squads[s.side === 0 ? 1 : 0]) {
      if (o.up === 0) continue;
      const d = len(o.mx - machine.x, o.mz - machine.z);
      if (d < T.SACK_CROWDED) return null;
      if (d < T.SACK_FROM || d > T.SACK_REACH) continue;
      let worth = 0;
      for (const f of this.fighters) {
        if (f.state !== 'up' || len(f.x - o.mx, f.z - o.mz) > T.SACK_SIZE) continue;
        worth += f.side === s.side ? -T.SACK_FRIEND : 1;
      }
      if (worth <= 0) continue;
      if (o.id === s.aim) worth += 100;
      // Of two equal ones the higher, for the same reason as in nearer().
      if (worth > most + 1e-9 || (worth > most - 1e-9 && best && o.mz > best.z)) { most = worth; best = { x: o.mx, z: o.mz }; }
    }
    return best;
  }

  /** A sack of gravel lands. It does not ask whose side anyone is on. */
  private crash(s: Stone): void {
    let hit = 0;
    for (const o of this.fighters) {
      if (o.state !== 'up') continue;
      const dx = o.x - s.x;
      const dz = o.z - s.z;
      const d = len(dx, dz);
      if (d > T.SACK_SIZE) continue;
      hit++;
      const share = (1 - (0.5 * d) / T.SACK_SIZE) / o.mass;
      const stuck = this.squads[o.side][o.squad]!.order === 'brace' ? T.SACK_BRACED : 1;
      this.hurt[o.id]! += T.SACK_HIT * share * stuck;
      this.hurtX[o.id]! += (dx / (d || 1)) * T.SACK_KNOCK * share;
      this.hurtZ[o.id]! += (dz / (d || 1)) * T.SACK_KNOCK * share;
    }
    this.events.push({ kind: 'crash', x: s.x, z: s.z, hit });
  }

  private strike(f: Fighter): boolean {
    const first = this.within(f);
    if (!first) return false;
    const force = T.TIRED_BLOW + (1 - T.TIRED_BLOW) * f.stamina;
    this.land(first, f.arm, first.x - f.x, first.z - f.z, force);
    if (f.arm === 'mallet') {
      let second: Fighter | null = null;
      let near: number = T.SWEEP;
      for (const o of this.fighters) {
        if (o === first || o.side === f.side || o.state !== 'up') continue;
        const d = len(o.x - first.x, o.z - first.z);
        if (nearer(d, o, near, second)) { second = o; near = d; }
      }
      if (second) this.land(second, f.arm, second.x - f.x, second.z - f.z, force);
    }
    return true;
  }

  private land(o: Fighter, arm: Arm, dx: number, dz: number, force: number): void {
    const w = T.ARMS[arm];
    const d = len(dx, dz) || 1;
    let past = force;
    if (-(dx * o.fx + dz * o.fz) / d > T.GUARD) {
      if (o.arm === 'shield') past *= T.PAST_SHIELD[arm];
      if (this.squads[o.side][o.squad]!.order === 'brace') past *= T.PAST_BRACE;
    }
    if (o.arm === 'pony' && arm === 'pole') past *= T.POKED_OFF;
    this.hurt[o.id]! += (w.hit * past) / o.mass;
    this.hurtX[o.id]! += (dx / d) * (w.knock * past) / o.mass;
    this.hurtZ[o.id]! += (dz / d) * (w.knock * past) / o.mass;
    // A poke in the ribs spoils a swing. That is what poles are for.
    if (arm === 'pole' && past > 0.5) this.spoiled[o.id] = 1;
    this.events.push({ kind: 'blow', arm, id: o.id, x: o.x, z: o.z, blocked: past < 0.5 });
  }

  /** Whoever stands past the line carries the posts along. */
  private updateBorder(dt: number): void {
    const b = this.border;
    const { pull, old } = this;
    const most = this.terrain.half - T.POST_KEEP;
    const reach = this.supply ? T.VALLEY_REACH : T.POST_REACH;
    pull.fill(0);
    old.set(b);
    for (const f of this.fighters) {
      if (f.state !== 'up') continue;
      const s = this.squads[f.side][f.squad]!;
      if (s.order === 'go' && s.apart < T.PASSING_BY) continue;
      const dir = f.side === 0 ? 1 : -1;
      const from = Math.max(0, Math.ceil(f.z - reach));
      const to = Math.min(b.length - 1, Math.floor(f.z + reach));
      for (let i = from; i <= to; i++) {
        const past = clamp((f.x - b[i]!) * dir + 0.4, 0, 1);
        pull[i]! += dir * past * (1 - Math.abs(f.z - i) / (reach + 0.3));
      }
    }
    for (let i = 0; i < b.length; i++) {
      const l = old[Math.max(0, i - 1)]!;
      const r = old[Math.min(b.length - 1, i + 1)]!;
      const v = clamp(pull[i]! * T.POST_RATE, -T.POST_MAX_SPEED, T.POST_MAX_SPEED);
      const tape = ((l + r) / 2 - old[i]!) * T.TAPE_PULL;
      b[i] = clamp(old[i]! + (v + tape) * dt, -most, most);
    }
    // The line goes round a hut on the far side, whoever stands there. Behind
    // each other's huts both countries want the same post, and then neither hut
    // moves it. Going hut by hut, the one furthest right always won.
    if (!this.supply) return;
    const [mine, theirs] = this.beyond;
    mine.fill(-Infinity);
    theirs.fill(Infinity);
    for (const h of this.supply.huts) {
      if (h.owner === null) continue;
      for (let i = h.site.z - T.HUT_POSTS; i <= h.site.z + T.HUT_POSTS; i++) {
        if (h.owner === 0) mine[i] = Math.max(mine[i]!, h.site.x + T.HUT_BEYOND);
        else theirs[i] = Math.min(theirs[i]!, h.site.x - T.HUT_BEYOND);
      }
    }
    const step = T.POST_MAX_SPEED * dt;
    for (let i = 0; i < b.length; i++) {
      const lo = mine[i]!;
      const hi = theirs[i]!;
      if (lo > hi) continue;
      if (b[i]! < lo) b[i] = Math.min(lo, Math.max(b[i]!, old[i]! + step));
      if (b[i]! > hi) b[i] = Math.max(hi, Math.min(b[i]!, old[i]! - step));
    }
  }
}
