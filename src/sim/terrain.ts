import * as T from './tuning.ts';
import * as V from './valley.ts';

/**
 * hill: the first map. The same on both sides, so neither country has the better
 *       half and both have to push somebody uphill sooner or later.
 * valley: the second map, see valley.ts.
 * lake: the third map. Ice between two shores, with an island in it.
 * meadow: an easy slope for the first chapters.
 * flat, ramp: only for tests. The ramp climbs toward side 1's home.
 */
export type TerrainKind = 'hill' | 'valley' | 'lake' | 'meadow' | 'flat' | 'ramp';
export interface Terrain {
  kind: TerrainKind;
  /** Half the width, and bottom to top, in whole meters. */
  half: number;
  depth: number;
  /** How long a match on it lasts. */
  seconds: number;
  height(x: number, z: number): number;
  /** Uphill direction times steepness. */
  grade(x: number, z: number): [number, number];
  /** 0 on dry land to 1 on bare ice. Left out where there is none. */
  ice?(x: number, z: number): number;
}

const softplus = (t: number, w: number) => (t / w > 30 ? t : w * Math.log(1 + Math.exp(t / w)));
const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** Derivative of softplus and of smooth. Written out because the slope is
 *  asked for several million times when a test plays a hundred matches. */
const logistic = (t: number, w: number) => 1 / (1 + Math.exp(-t / w));
const smoothSlope = (t: number) => (t <= 0 || t >= 1 ? 0 : 6 * t * (1 - t));

/** Meters over which the ground bends up toward each home. */
const BEND = 1.2;

/**
 * Four ledges with a rock face between each two, a ridge down the middle where
 * the border starts and a gully on each side, which is the easy way up. Gives
 * the height and both slopes. Every part is the same left and right.
 */
function mountain(x: number, z: number): [number, number, number] {
  const s = Math.sign(x);
  const a = Math.abs(x);
  // Edges of the ledges wander, or they would look like stairs.
  const w = 0.7 * Math.sin(a * 0.55 + 0.6);
  const wx = 0.7 * 0.55 * Math.cos(a * 0.55 + 0.6);
  let steps = 0;
  let stepsZ = 0;
  let stepsX = 0;
  T.FACES.forEach((at, i) => {
    const sign = i % 2 === 0 ? 1 : -1;
    const t = (z - at - sign * w) / T.FACE_WIDE + 0.5;
    const d = (T.FACE_RISE * smoothSlope(t)) / T.FACE_WIDE;
    steps += T.FACE_RISE * smooth(t);
    stepsZ += d;
    stepsX -= d * sign * wx;
  });
  // The same climb without steps, for the gullies.
  const even = (T.FACE_RISE * T.FACES.length) / T.FIELD_Z;
  const g = Math.exp(-(((a - T.GULLY_AT) / T.GULLY_WIDE) ** 2));
  const gx = ((-2 * (a - T.GULLY_AT)) / (T.GULLY_WIDE * T.GULLY_WIDE)) * g;
  const r = T.GULLY_EVEN * g;
  const rx = T.GULLY_EVEN * gx;
  const top = smooth((z - 1) / 7);
  const topZ = smoothSlope((z - 1) / 7) / 7;
  const ridge = T.RIDGE * Math.exp(-((a / T.RIDGE_WIDE) ** 2));
  const ridgeX = ((-2 * a) / (T.RIDGE_WIDE * T.RIDGE_WIDE)) * ridge;
  const h = T.LEDGE_TILT * z + (1 - r) * steps + r * even * z + (ridge - T.GULLY * g) * top
    + T.HOME_RISE * softplus(a - T.HOME_RISE_FROM, BEND);
  const hx = s * ((1 - r) * stepsX + rx * (even * z - steps) + (ridgeX - T.GULLY * gx) * top + T.HOME_RISE * logistic(a - T.HOME_RISE_FROM, BEND));
  const hz = T.LEDGE_TILT + (1 - r) * stepsZ + r * even + (ridge - T.GULLY * g) * topZ;
  return [h, hx, hz];
}

/** Two shores, a cliff at the far end and an island, with ice in between. */
function lake(x: number, z: number): [number, number, number] {
  const s = Math.sign(x);
  const a = Math.abs(x);
  const dz = z - T.ISLE_AT;
  const isle = T.ISLE * Math.exp(-(x * x + dz * dz) / (T.ISLE_WIDE * T.ISLE_WIDE));
  const k = -2 / (T.ISLE_WIDE * T.ISLE_WIDE);
  return [
    T.SHORE_RISE * softplus(a - T.SHORE_AT, 0.8) + T.CLIFF_RISE * softplus(z - T.ICE_TO, 0.6) + isle,
    s * T.SHORE_RISE * logistic(a - T.SHORE_AT, 0.8) + isle * k * x,
    T.CLIFF_RISE * logistic(z - T.ICE_TO, 0.6) + isle * k * dz,
  ];
}

function ice(x: number, z: number): number {
  const a = Math.abs(x);
  const r = Math.sqrt(x * x + (z - T.ISLE_AT) ** 2);
  // The shoreline wanders a little, the same way on both sides.
  const shore = T.SHORE_AT + 0.7 * Math.sin(z * 0.6);
  return smooth(shore - a) * smooth(z - T.ICE_FROM) * smooth(T.ICE_TO - z) * smooth(r - T.ISLE_WIDE + 0.4);
}

function meadow(x: number, z: number): [number, number, number] {
  const s = Math.sign(x);
  const a = Math.abs(x);
  const ridge = T.MEADOW_RIDGE * Math.exp(-((a / T.RIDGE_WIDE) ** 2));
  return [
    T.MEADOW_TILT * z + ridge + T.MEADOW_HOME * softplus(a - T.HOME_RISE_FROM, BEND),
    s * (((-2 * a) / (T.RIDGE_WIDE * T.RIDGE_WIDE)) * ridge + T.MEADOW_HOME * logistic(a - T.HOME_RISE_FROM, BEND)),
    T.MEADOW_TILT,
  ];
}

const RAMP = 0.2;

export function makeTerrain(kind: TerrainKind): Terrain {
  const size = { half: T.FIELD_X, depth: T.FIELD_Z, seconds: T.MATCH_SECONDS };
  if (kind === 'valley') return { kind, half: V.HALF, depth: V.DEPTH, seconds: T.VALLEY_SECONDS, height: V.height, grade: V.grade };
  if (kind === 'hill') {
    return { kind, ...size, height: (x, z) => mountain(x, z)[0], grade: (x, z) => { const m = mountain(x, z); return [m[1], m[2]]; } };
  }
  if (kind === 'lake' || kind === 'meadow') {
    const all = kind === 'lake' ? lake : meadow;
    const land = { kind, ...size, height: (x: number, z: number) => all(x, z)[0], grade: (x: number, z: number): [number, number] => { const m = all(x, z); return [m[1], m[2]]; } };
    return kind === 'lake' ? { ...land, ice } : land;
  }
  if (kind === 'ramp') return { kind, ...size, height: (x) => RAMP * (x + T.FIELD_X), grade: () => [RAMP, 0] };
  return { kind, ...size, height: () => 0, grade: () => [0, 0] };
}
