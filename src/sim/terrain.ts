import { FIELD_X, FIELD_Z, HOME_RISE, HOME_RISE_FROM, SLOPE, SPUR_HEIGHT, SPUR_WIDTH } from './tuning.ts';

/**
 * hill: the map. The same on both sides, so neither country has the better
 *       half and both have to push somebody uphill sooner or later.
 * flat, ramp: only for tests. The ramp climbs toward side 1's home.
 */
export type TerrainKind = 'hill' | 'flat' | 'ramp';
export interface Terrain {
  kind: TerrainKind;
  height(x: number, z: number): number;
  /** Uphill direction times steepness. */
  grade(x: number, z: number): [number, number];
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

const FOOT = 5;
const LEDGE = FIELD_Z - 6;
const BEND = 1.2;
const FLAT = 0.04;
const TOP = 0.1;

/** A flat run-out at the bottom, a steep middle and an easier ledge on top,
 *  with the spur down the middle and rising ground near each home. */
function hill(x: number, z: number): number {
  const mountain =
    FLAT * z + (SLOPE - FLAT) * softplus(z - FOOT, BEND) - (SLOPE - TOP) * softplus(z - LEDGE, BEND);
  const spur = SPUR_HEIGHT * Math.exp(-((x / SPUR_WIDTH) ** 2)) * smooth((z - 1) / 7);
  const home = HOME_RISE * softplus(Math.abs(x) - HOME_RISE_FROM, BEND);
  return mountain + spur + home;
}

function hillGrade(x: number, z: number): [number, number] {
  const bump = SPUR_HEIGHT * Math.exp(-((x / SPUR_WIDTH) ** 2));
  const gx =
    ((-2 * x) / (SPUR_WIDTH * SPUR_WIDTH)) * bump * smooth((z - 1) / 7) +
    Math.sign(x) * HOME_RISE * logistic(Math.abs(x) - HOME_RISE_FROM, BEND);
  const gz =
    FLAT + (SLOPE - FLAT) * logistic(z - FOOT, BEND) - (SLOPE - TOP) * logistic(z - LEDGE, BEND) +
    (bump * smoothSlope((z - 1) / 7)) / 7;
  return [gx, gz];
}

const RAMP = 0.2;

export function makeTerrain(kind: TerrainKind): Terrain {
  if (kind === 'hill') return { kind, height: hill, grade: hillGrade };
  if (kind === 'ramp') return { kind, height: (x) => RAMP * (x + FIELD_X), grade: () => [RAMP, 0] };
  return { kind, height: () => 0, grade: () => [0, 0] };
}
