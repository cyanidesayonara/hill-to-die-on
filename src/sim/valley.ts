import * as T from './tuning.ts';

/**
 * The second map: two valleys with a wall of rock between them and three ways
 * through it. The low pass is wide, the middle one is short and the high one
 * is steep and narrow. Everything is worked out from the distance to the
 * middle, so both countries have the same valley.
 */

/** As in match.ts: browsers may round Math.hypot differently. */
export const len = (x: number, z: number): number => Math.sqrt(x * x + z * z);

export interface Spot { x: number; z: number }
/** A place beside the road where a hut fits. */
export interface Site extends Spot { pass: number; /** Meters along the road from each camp. */ from: [number, number] }
export interface Road { points: Spot[]; length: number }

export const HALF = T.VALLEY_X;
export const DEPTH = T.VALLEY_Z;
/** Where the passes cross the middle, from the bottom of the map to the top. */
export const PASSES = [14, 42, 68] as const;
export const CAMP = { x: 50, z: 42 } as const;

const smooth = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };

/** Meters inside the rock, or how far outside when negative. a is the
 *  distance from the middle. Two spurs reach out into the valley, so going
 *  from one pass to the next means going round. */
function rock(a: number, z: number): number {
  const w = 0.7 * Math.sin(a * 0.7 + z * 0.3) + 0.35 * Math.sin(a * 1.9 - z * 0.8);
  const spur = (at: number, tall: number, reach: number) =>
    Math.min(tall - (tall - 1.6) * (a / reach) - Math.abs(z - at), (reach - a) * 0.7);
  return w * 0.8 + Math.max(
    spur(29, 7.6, 24),
    spur(55.5, 8, 26),
    5.5 - a * 0.4 - z,
    z - (72.6 + a * 0.4),
  );
}

/** Hills on the valley floor, as x, z, height and width. The two big ones look
 *  down on the roads to the low and the high pass. */
const MOUNDS = [[31, 25, 3.6, 7], [35, 58, 4.4, 8], [23, 47, 1.6, 4.5], [47, 73, 4, 8], [46, 10, 3, 7]] as const;

function shape(a: number, z: number): number {
  let h = T.VALLEY_TILT * z;
  // How high the ground stands under the border in each pass.
  const [p, q, r] = T.PASS_RISE;
  const crest = p + (q - p) * smooth((z - 20) / 16) + (r - q) * smooth((z - 48) / 14);
  h += crest * Math.exp(-((a / T.PASS_WIDE) ** 2));
  for (const [x, at, tall, wide] of MOUNDS) h += tall * Math.exp(-(((a - x) ** 2 + (z - at) ** 2) / (wide * wide)));
  h += T.VALLEY_HOME * Math.max(0, a - 42);
  const d = rock(a, z);
  if (d > -1) h += T.ROCK_RISE * smooth((d + 1) / 4.5);
  return h;
}

// Lookups. The slope is asked for several million times a match.
const FINE = 0.5;
const NX = Math.round((HALF + 2) / FINE) + 1;
const NZ = Math.round((DEPTH + 4) / FINE) + 1;
const LOW = -2;
let table: { h: Float32Array; gx: Float32Array; gz: Float32Array; solid: Uint8Array } | null = null;

function tables() {
  if (table) return table;
  const t = { h: new Float32Array(NX * NZ), gx: new Float32Array(NX * NZ), gz: new Float32Array(NX * NZ), solid: new Uint8Array(NX * NZ) };
  const e = 0.05;
  for (let j = 0; j < NZ; j++) {
    for (let i = 0; i < NX; i++) {
      const a = i * FINE;
      const z = LOW + j * FINE;
      const k = j * NX + i;
      t.h[k] = shape(a, z);
      t.gx[k] = i === 0 ? 0 : (shape(a + e, z) - shape(a - e, z)) / (2 * e);
      t.gz[k] = (shape(a, z + e) - shape(a, z - e)) / (2 * e);
      t.solid[k] = rock(a, z) > 0 ? 1 : 0;
    }
  }
  table = t;
  return t;
}

function read(f: Float32Array, a: number, z: number): number {
  const u = Math.min(NX - 1.001, a / FINE);
  const v = Math.min(NZ - 1.001, Math.max(0, (z - LOW) / FINE));
  const i = Math.floor(u);
  const j = Math.floor(v);
  const k = j * NX + i;
  const p = f[k]! + (f[k + 1]! - f[k]!) * (u - i);
  const q = f[k + NX]! + (f[k + NX + 1]! - f[k + NX]!) * (u - i);
  return p + (q - p) * (v - j);
}

/** Outside the field the shape itself, for the picture. */
export const height = (x: number, z: number): number => {
  const a = Math.abs(x);
  return a > HALF || z < 0 || z > DEPTH ? shape(a, z) : read(tables().h, a, z);
};
export function grade(x: number, z: number): [number, number] {
  const t = tables();
  const a = Math.abs(x);
  return [Math.sign(x) * read(t.gx, a, z), read(t.gz, a, z)];
}

/** Rock nobody can stand on. */
export function blocked(x: number, z: number): boolean {
  const i = Math.min(NX - 1, Math.round(Math.abs(x) / FINE));
  const j = Math.min(NZ - 1, Math.max(0, Math.round((z - LOW) / FINE)));
  return tables().solid[j * NX + i] === 1;
}

/** Meters between two looks along a line. More than half a square of the
 *  lookup, and people walked into corners they had not seen. */
const STRIDE = 0.25;

/** Can somebody walk straight there? */
export function clear(x0: number, z0: number, x1: number, z1: number): boolean {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const n = Math.ceil(Math.sqrt(dx * dx + dz * dz) / STRIDE);
  for (let i = 1; i <= n; i++) if (blocked(x0 + (dx * i) / n, z0 + (dz * i) / n)) return false;
  return true;
}

// The way round -------------------------------------------------------------

const CELL = 2;
/** An odd number, so that one column stands on the middle. With an even one
 *  whatever lay exactly between two cells, the middle huts and both camps,
 *  was counted one cell to the right, and the left won 74 matches of 116. */
const CX = (HALF * 2) / CELL + 1;
const CZ = DEPTH / CELL;
const cellX = (c: number) => (c % CX) * CELL - HALF;
const cellZ = (c: number) => Math.floor(c / CX) * CELL + CELL / 2;
let open: Uint8Array | null = null;
/** For each cell somebody was sent to: how far it is from everywhere. */
const fields = new Map<number, Float32Array>();

function openCells(): Uint8Array {
  if (open) return open;
  open = new Uint8Array(CX * CZ);
  for (let c = 0; c < open.length; c++) open[c] = Math.abs(cellX(c)) < HALF - 1 && rock(Math.abs(cellX(c)), cellZ(c)) < -0.9 ? 1 : 0;
  return open;
}

/** The nearest cell with room to stand. Of two equally near, the one further
 *  up, then the one nearer the middle: neither is left or right. */
function cellAt(x: number, z: number): number {
  const free = openCells();
  const i = (CX - 1) / 2 + Math.sign(x) * Math.min((CX - 1) / 2, Math.round(Math.abs(x) / CELL));
  const j = Math.min(CZ - 1, Math.max(0, Math.floor(z / CELL)));
  if (free[j * CX + i]) return j * CX + i;
  let best = -1;
  let near = Infinity;
  for (let c = 0; c < free.length; c++) {
    if (!free[c]) continue;
    const d = (cellX(c) - x) ** 2 + (cellZ(c) - z) ** 2;
    if (d < near - 1e-6 || (d < near + 1e-6 && better(c, best))) { near = Math.min(near, d); best = c; }
  }
  return best;
}
const better = (c: number, than: number) => {
  const up = cellZ(c) - cellZ(than);
  return up > 0 || (up === 0 && Math.abs(cellX(c)) < Math.abs(cellX(than)));
};

function neighbors(c: number, visit: (n: number, step: number) => void): void {
  const free = openCells();
  const i = c % CX;
  const j = Math.floor(c / CX);
  for (let v = -1; v <= 1; v++) {
    for (let u = -1; u <= 1; u++) {
      if ((u === 0 && v === 0) || i + u < 0 || i + u >= CX || j + v < 0 || j + v >= CZ) continue;
      const n = c + v * CX + u;
      // Not round the corner of a rock.
      if (!free[n] || (u !== 0 && v !== 0 && (!free[c + u] || !free[c + v * CX]))) continue;
      visit(n, u !== 0 && v !== 0 ? Math.SQRT2 : 1);
    }
  }
}

function field(to: number): Float32Array {
  const known = fields.get(to);
  if (known) return known;
  const far = new Float32Array(CX * CZ).fill(Infinity);
  far[to] = 0;
  // Distances are small, so a list for every quarter step does for a heap.
  const lists: number[][] = [[to]];
  for (let at = 0; at < lists.length; at++) {
    const list = lists[at];
    if (!list) continue;
    for (let k = 0; k < list.length; k++) {
      const c = list[k]!;
      const d = far[c]!;
      if (Math.floor(d * 4) < at) continue;
      neighbors(c, (n, step) => {
        const next = Math.fround(d + step);
        if (next >= far[n]!) return;
        far[n] = next;
        (lists[Math.floor(next * 4)] ??= []).push(n);
      });
    }
  }
  fields.set(to, far);
  return far;
}

/** How many steps ahead along the way somebody looks for a short cut. */
const AHEAD = 16;

/** Where to walk now to end up at (tx, tz): the place itself if nothing is in
 *  the way, and otherwise the furthest point of the way round in sight. From
 *  one middle hut to the next both ways round the rock are equally long. Then
 *  it is the one round their own side, -1 or 1: everybody used to go left,
 *  which is a quiet walk for one country and past the camp of the other. */
export function toward(x: number, z: number, tx: number, tz: number, home: number): Spot {
  if (clear(x, z, tx, tz)) return { x: tx, z: tz };
  const to = cellAt(tx, tz);
  const far = field(to);
  const here = cellAt(x, z);
  let c = here;
  let seen = -1;
  for (let i = 0; i < AHEAD && c !== to; i++) {
    let best = c;
    neighbors(c, (n) => {
      const d = far[n]! - far[best]!;
      if (d < 0 || (d === 0 && best !== c && (better(n, best) || (!better(best, n) && (cellX(n) - cellX(best)) * home > 0)))) best = n;
    });
    if (best === c) break;
    c = best;
    if (!clear(x, z, cellX(c), cellZ(c))) break;
    seen = c;
  }
  // Right up against the rock nothing is in sight. One step away from it first.
  if (seen < 0) seen = len(cellX(here) - x, cellZ(here) - z) > 0.4 ? here : c;
  return { x: cellX(seen), z: cellZ(seen) };
}

/** Meters to walk from one place to another. */
export function walk(x: number, z: number, tx: number, tz: number): number {
  if (clear(x, z, tx, tz)) return Math.sqrt((tx - x) ** 2 + (tz - z) ** 2);
  return field(cellAt(tx, tz))[cellAt(x, z)]! * CELL;
}

/** The place itself, or the nearest one where somebody can stand. */
export function footing(x: number, z: number): Spot {
  if (!blocked(x, z)) return { x, z };
  const c = cellAt(x, z);
  return { x: cellX(c), z: cellZ(c) };
}

// Roads and huts --------------------------------------------------------------

const SITE_X = 17;
/** From the left camp to the middle, one road for each pass. */
const LEFT: [number, number][][] = [
  [[-50, 42], [-38, 41], [-33, 31], [-27, 19], [-SITE_X, 14], [0, 14]],
  [[-50, 42], [-38, 41], [-30, 42], [-SITE_X, 42], [0, 42]],
  [[-50, 42], [-38, 41], [-34, 52], [-28, 64], [-SITE_X, 68], [0, 68]],
];
const measure = (p: Spot[]) => p.reduce((sum, q, i) => (i ? sum + len(q.x - p[i - 1]!.x, q.z - p[i - 1]!.z) : 0), 0);

/** One road through each pass, from the left camp to the right one. */
export const ROADS: Road[] = LEFT.map((half) => {
  const left = half.map(([x, z]) => ({ x, z }));
  const points = [...left, ...left.slice(0, -1).reverse().map((p) => ({ x: -p.x, z: p.z }))];
  return { points, length: measure(points) };
});

/** Three huts on every road: before the pass, in it and behind it. */
export const SITES: Site[] = LEFT.flatMap((half, pass) => {
  const whole = measure(half.map(([x, z]) => ({ x, z })));
  const early = whole - SITE_X;
  const z = PASSES[pass]!;
  return [-SITE_X, 0, SITE_X].map((x, i): Site => {
    const from = i === 0 ? early : i === 1 ? whole : whole + SITE_X;
    return { x, z, pass, from: [from, 2 * whole - from] };
  });
});

/** The spot a number of meters along a road, counted from one of the camps. */
export function along(road: Road, meters: number, side: 0 | 1): Spot {
  let left = side === 0 ? meters : road.length - meters;
  for (let i = 1; i < road.points.length; i++) {
    const p = road.points[i - 1]!;
    const q = road.points[i]!;
    const l = len(q.x - p.x, q.z - p.z);
    if (left <= l || i === road.points.length - 1) {
      const u = Math.min(1, Math.max(0, left / l));
      return { x: p.x + (q.x - p.x) * u, z: p.z + (q.z - p.z) * u };
    }
    left -= l;
  }
  return road.points[0]!;
}

/** Meters from a spot to the nearest road. For the picture. */
export function toRoad(x: number, z: number): number {
  let best = Infinity;
  for (const r of ROADS) {
    for (let i = 1; i < r.points.length; i++) {
      const p = r.points[i - 1]!;
      const q = r.points[i]!;
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      const u = Math.min(1, Math.max(0, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz)));
      best = Math.min(best, len(x - p.x - dx * u, z - p.z - dz * u));
    }
  }
  return best;
}
