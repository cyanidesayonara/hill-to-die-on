import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Fighter, Match, Side } from '../sim/match.ts';
import { ARMS } from '../sim/tuning.ts';
import { paint } from './ground.ts';
import { COAT, COAT_LIGHT } from './look.ts';

/**
 * What people on foot carry. Both countries have the same four things, round on
 * one side and square on the other, and far too big, because from above the
 * weapon is how a squad is told apart. The bad ends are padded.
 */
const CANE = 0xd9b36a;
const CANE_DARK = 0xa97c3a;
const WOOD = 0x8a5a34;
const PAD = 0xf6efe0;

const part = (g: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0) => {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute('uv');
  return paint(n.translate(x, y, z), color);
};

/** Everything hangs down from the shoulder like an arm, so a weapon and the
 *  hands that hold it turn by the same angle. */
export function weaponShape(arm: 'shield' | 'pole' | 'mallet' | 'sling', side: Side): THREE.BufferGeometry {
  const round = side === 0;
  const stick = (r: number, l: number, y: number, c: number) =>
    part(round ? new THREE.CylinderGeometry(r, r, l, 8) : new THREE.BoxGeometry(r * 1.8, l, r * 1.8), c, 0, y, 0);
  if (arm === 'shield') {
    // Woven cane, facing +z.
    const rings = round
      ? [[0.62, CANE], [0.47, CANE_DARK], [0.36, CANE], [0.2, COAT_LIGHT[0]]].map(([r, c], i) =>
        part(new THREE.CylinderGeometry(r!, r!, 0.07, 20).rotateX(Math.PI / 2), c!, 0, 0, i * 0.035))
      : [[1.12, CANE], [0.86, CANE_DARK], [0.66, CANE], [0.36, COAT_LIGHT[1]]].map(([w, c], i) =>
        part(new THREE.BoxGeometry(w!, w!, 0.07), c!, 0, 0, i * 0.035));
    return mergeGeometries(rings);
  }
  if (arm === 'pole') {
    const knots = [-0.2, -0.9, -1.5].map((y) => stick(0.075, 0.07, y, CANE_DARK));
    const pad = round ? new THREE.SphereGeometry(0.19, 10, 8) : new RoundedBoxGeometry(0.32, 0.32, 0.32, 1, 0.04);
    return mergeGeometries([stick(0.055, 2.9, -0.75, CANE), ...knots, part(pad, PAD, 0, -2.2, 0)]);
  }
  if (arm === 'mallet') {
    const head = round ? new THREE.SphereGeometry(0.42, 14, 10) : new RoundedBoxGeometry(0.72, 0.6, 0.72, 2, 0.06);
    const band = round ? new THREE.TorusGeometry(0.4, 0.06, 6, 18).rotateX(Math.PI / 2) : new THREE.BoxGeometry(0.77, 0.14, 0.77);
    return mergeGeometries([stick(0.06, 1.15, -0.75, WOOD), part(head, PAD, 0, -1.5, 0), part(band, COAT[side], 0, -1.5, 0)]);
  }
  const pouch = round ? new THREE.SphereGeometry(0.15, 8, 6) : new THREE.BoxGeometry(0.25, 0.25, 0.25);
  return mergeGeometries([stick(0.03, 0.6, -0.78, WOOD), part(pouch, 0x6d6a66, 0, -1.12, 0)]);
}

/** How long a finished blow stays in the arms. */
const FOLLOW = 0.3;

export interface Grip {
  /** Angle of the weapon, as an arm hangs: 0 is down, -PI/2 is forward. */
  angle: number;
  /** Meters it is thrust forward. */
  thrust: number;
  follow: number;
  was: number;
  spin: number;
}
export const newGrip = (): Grip => ({ angle: -2.6, thrust: 0, follow: 0, was: -1, spin: 0 });

const FORWARD = -Math.PI / 2;

/** Moves a weapon toward where it should be. Returns how far the body goes
 *  along with the blow, forward and down. */
export function swing(g: Grip, f: Fighter, match: Match, dt: number): number {
  const s = match.squads[f.side][f.squad]!;
  const w = ARMS[f.arm];
  if (g.was >= 0 && f.swing < 0) g.follow = FOLLOW;
  g.was = f.swing;
  g.follow = Math.max(0, g.follow - dt);
  const marching = s.order === 'go' || s.order === 'fallback';
  const back = f.swing >= 0 ? Math.min(1, f.swing / w.windup) : 0;
  let angle = -2.6;
  let thrust = 0;
  let body = 0;
  let speed = 10;
  if (f.arm === 'pole') {
    angle = marching ? -2.75 : FORWARD - 0.12;
    if (back) thrust = -0.6 * back;
    if (g.follow) { thrust = 0.75; speed = 40; body = 0.15; }
  } else if (f.arm === 'mallet') {
    angle = marching ? -2.5 : -2.2;
    if (back) { angle = -2.2 - 1.25 * back; body = -0.3 * back; }
    if (g.follow) { angle = -0.75; speed = 32; body = 0.55; }
  } else if (f.arm === 'sling') {
    g.spin += dt * (back ? 26 : 0);
    angle = back ? Math.PI + g.spin % (Math.PI * 2) : -0.3;
    if (back) { g.angle = angle; return -0.12; }
    if (g.follow) { g.angle = -1.2; body = 0.3; }
  } else if (f.arm === 'shield') angle = 0;
  const k = 1 - Math.exp(-dt * speed);
  g.angle += (angle - g.angle) * k;
  g.thrust += (thrust - g.thrust) * k;
  return body;
}
