import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Match, Side } from '../sim/match.ts';
import { SACK_EVERY, SACK_SIZE } from '../sim/tuning.ts';
import { paint } from './ground.ts';
import { COAT, COAT_LIGHT } from './look.ts';

/**
 * Ponies, throwers and the sacks they throw. Both countries have the same
 * pony and the same machine, round on one side and square on the other.
 * Nothing ever happens to a pony. When its rider comes off, it stops for
 * grass until he is back.
 */
const PONY = 0xa9784f;
const PONY_DARK = 0x5a3d28;
const WOOD = 0x8a5a34;
const WOOD_DARK = 0x6b4426;
const ROPE = 0xe2cf9c;
const SACK = 0xc9b083;
/** How high a rider's hips are above the ground. */
export const SADDLE = 1.36;
/** Meters a second a pony trots back to its rider. */
const TROT = 5;

const part = (g: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0) => {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute('uv');
  return paint(n.translate(x, y, z), color);
};
/** A bar from one point to another. */
function bar(round: boolean, r: number, a: THREE.Vector3Like, b: THREE.Vector3Like, color: number): THREE.BufferGeometry {
  const from = new THREE.Vector3(a.x, a.y, a.z);
  const way = new THREE.Vector3(b.x, b.y, b.z).sub(from);
  const l = way.length();
  const g = round ? new THREE.CylinderGeometry(r, r, l, 8) : new THREE.BoxGeometry(r * 1.8, l, r * 1.8);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.divideScalar(l));
  const mid = from.addScaledVector(way, l / 2);
  return part(g.applyQuaternion(turn), color, mid.x, mid.y, mid.z);
}
const v = (x: number, y: number, z: number) => ({ x, y, z });

/** Faces +z, stands on the ground. */
function ponyShape(side: Side): THREE.BufferGeometry {
  const round = side === 0;
  const box = (w: number, h: number, d: number) => new RoundedBoxGeometry(w, h, d, 1, 0.05);
  const eyes = [-1, 1].map((s) => part(new THREE.SphereGeometry(0.05, 6, 5), 0x1c1a18, s * (round ? 0.17 : 0.19), 1.62, 1.12));
  const ears = [-1, 1].map((s) => part(new THREE.ConeGeometry(0.08, 0.2, 5), PONY_DARK, s * 0.11, 1.88, 0.88));
  const both = [...eyes, ...ears];
  if (round) {
    return mergeGeometries([
      ...both,
      part(new THREE.CapsuleGeometry(0.42, 0.62, 5, 14).rotateX(Math.PI / 2), PONY, 0, 0.86, 0),
      part(new THREE.CylinderGeometry(0.455, 0.455, 0.62, 16, 1, true).rotateX(Math.PI / 2), COAT_LIGHT[0], 0, 0.87, -0.02),
      part(new THREE.CapsuleGeometry(0.2, 0.5, 4, 10).rotateX(0.5), PONY, 0, 1.3, 0.72),
      part(new THREE.CapsuleGeometry(0.18, 0.28, 4, 10).rotateX(1.95), PONY, 0, 1.56, 1.1),
      part(new THREE.SphereGeometry(0.17, 10, 8), 0xe8d3b4, 0, 1.47, 1.3),
      part(new THREE.CapsuleGeometry(0.08, 0.6, 3, 6).rotateX(0.5), PONY_DARK, 0, 1.46, 0.6),
      part(new THREE.CapsuleGeometry(0.09, 0.4, 3, 7).rotateX(0.35), PONY_DARK, 0, 0.82, -0.84),
    ]);
  }
  return mergeGeometries([
    ...both,
    part(box(0.78, 0.72, 1.36), PONY, 0, 0.88, 0),
    part(new THREE.BoxGeometry(0.84, 0.78, 0.62), COAT_LIGHT[1], 0, 0.88, -0.02),
    part(box(0.34, 0.8, 0.36).rotateX(0.45), PONY, 0, 1.34, 0.72),
    part(box(0.36, 0.34, 0.6), PONY, 0, 1.58, 1.02),
    part(box(0.38, 0.28, 0.2), 0xe8d3b4, 0, 1.53, 1.34),
    part(new THREE.BoxGeometry(0.12, 0.76, 0.14).rotateX(0.45), PONY_DARK, 0, 1.46, 0.56),
    part(new THREE.BoxGeometry(0.16, 0.56, 0.16).rotateX(0.3), PONY_DARK, 0, 0.84, -0.8),
  ]);
}

function hoofShape(side: Side): THREE.BufferGeometry {
  const leg = side === 0 ? new THREE.CapsuleGeometry(0.11, 0.3, 3, 8) : new THREE.BoxGeometry(0.2, 0.52, 0.2);
  const hoof = side === 0 ? new THREE.CylinderGeometry(0.11, 0.14, 0.13, 9) : new THREE.BoxGeometry(0.24, 0.13, 0.24);
  return mergeGeometries([part(leg, PONY, 0, -0.24, 0), part(hoof, 0x2a2420, 0, -0.49, 0)]);
}

interface Pony { x: number; z: number; yaw: number; step: number; nose: number }

export class Ponies {
  private readonly riders: number[][] = [[], []];
  private readonly ponies: Pony[][] = [[], []];
  private readonly body: (THREE.InstancedMesh | null)[] = [];
  private readonly legs: (THREE.InstancedMesh | null)[] = [];
  private readonly match: Match;
  private readonly root = new THREE.Matrix4();
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1);

  constructor(match: Match, make: (g: THREE.BufferGeometry, count: number) => THREE.InstancedMesh) {
    this.match = match;
    for (const side of [0, 1] as const) {
      this.riders[side] = match.fighters.filter((f) => f.side === side && f.arm === 'pony').map((f) => f.id);
      const n = this.riders[side]!.length;
      this.ponies[side] = this.riders[side]!.map((id) => {
        const f = match.fighters[id]!;
        return { x: f.x, z: f.z, yaw: Math.atan2(f.fx, -f.fz), step: id, nose: 0 };
      });
      this.body.push(n ? make(ponyShape(side), n) : null);
      this.legs.push(n ? make(hoofShape(side), n * 4) : null);
    }
  }

  update(dt: number, time: number, shown: (id: number) => { x: number; z: number; yaw: number }): void {
    for (const side of [0, 1] as const) {
      const body = this.body[side];
      const legs = this.legs[side];
      if (!body || !legs) continue;
      this.riders[side]!.forEach((id, i) => {
        const f = this.match.fighters[id]!;
        const at = this.ponies[side]![i]!;
        const rider = shown(id);
        const ridden = f.state === 'up' || f.state === 'back';
        const dx = rider.x - at.x;
        const dz = rider.z - at.z;
        const far = Math.hypot(dx, dz);
        const was = { x: at.x, z: at.z };
        if (ridden && far < 0.6) { at.x = rider.x; at.z = rider.z; }
        // Back in the saddle: it comes to meet him, which nobody will notice.
        else if (ridden) { const k = Math.min(1, dt * 12); at.x += dx * k; at.z += dz * k; }
        // He is down there somewhere. No hurry.
        else if (f.state === 'sulk' && far > 1.7) { const k = Math.min(1, (TROT * dt) / far); at.x += dx * k; at.z += dz * k; }
        const went = Math.hypot(at.x - was.x, at.z - was.z);
        const yaw = ridden ? rider.yaw : went > 0.005 ? Math.atan2(dx, -dz) : at.yaw;
        at.yaw = turn(at.yaw, yaw, 1 - Math.exp(-dt * 8));
        at.step += went * 2.6;
        const run = Math.min(1, went / Math.max(dt, 0.001) / 4);
        const nose = ridden || went > 0.005 ? 0 : 0.32 + Math.sin(time * 5 + id) * 0.04;
        at.nose += (nose - at.nose) * (1 - Math.exp(-dt * 4));
        this.q.setFromEuler(this.e.set(at.nose + Math.sin(at.step) * 0.09 * run, at.yaw, 0, 'YXZ'));
        const y = this.match.terrain.height(at.x, at.z) + Math.abs(Math.sin(at.step)) * 0.12 * run;
        this.root.compose(this.p.set(at.x, y, -at.z), this.q, this.one);
        body.setMatrixAt(i, this.root);
        for (let k = 0; k < 4; k++) {
          // Front pair and back pair, as in a gallop.
          const front = k < 2;
          const swing = Math.sin(at.step + (front ? 0 : 2.2) + (k % 2) * 0.5) * 0.85 * run;
          this.q.setFromEuler(this.e.set(swing - at.nose, 0, 0, 'XYZ'));
          this.m.compose(this.p.set(k % 2 ? 0.22 : -0.22, 0.56, front ? 0.42 : -0.42), this.q, this.one).premultiply(this.root);
          legs.setMatrixAt(i * 4 + k, this.m);
        }
      });
      body.instanceMatrix.needsUpdate = true;
      legs.instanceMatrix.needsUpdate = true;
    }
  }
}

/** Height of the axle, and the angles of the beam: loaded and let go. */
const AXLE = 1.95;
const LOADED = -0.62;
const THROWN = 1.75;
/** Seconds of loading in which the beam comes down again. */
const LOWER = 2.5;

function frameShape(side: Side): THREE.BufferGeometry {
  const round = side === 0;
  const parts: THREE.BufferGeometry[] = [];
  for (const x of [-0.5, 0.5]) {
    parts.push(
      bar(round, 0.075, v(x, 0.25, -0.85), v(x * 0.8, AXLE, 0), WOOD),
      bar(round, 0.075, v(x, 0.25, 0.85), v(x * 0.8, AXLE, 0), WOOD),
      bar(round, 0.08, v(x, 0.28, -1.1), v(x, 0.28, 1.1), WOOD_DARK));
    for (const z of [-0.8, 0.8]) {
      parts.push(part(round ? new THREE.CylinderGeometry(0.29, 0.29, 0.13, 14).rotateZ(Math.PI / 2)
        : new THREE.BoxGeometry(0.13, 0.5, 0.5), WOOD_DARK, x * 1.28, 0.28, z));
    }
  }
  parts.push(bar(round, 0.09, v(-0.55, AXLE, 0), v(0.55, AXLE, 0), WOOD_DARK), bar(round, 0.07, v(-0.5, 0.28, 0.9), v(0.5, 0.28, 0.9), WOOD));
  // Whose it is, on both flanks.
  for (const x of [-0.56, 0.56]) {
    parts.push(part(round ? new THREE.CylinderGeometry(0.36, 0.36, 0.06, 18).rotateZ(Math.PI / 2) : new THREE.BoxGeometry(0.06, 0.62, 0.62), COAT_LIGHT[side], x, 1.15, 0));
  }
  return mergeGeometries(parts);
}

/** Turns about the axle. The long end is at -z. */
function beamShape(side: Side): THREE.BufferGeometry {
  const round = side === 0;
  const ropes = [-0.22, 0, 0.22].map((x) => bar(round, 0.025, v(x * 0.4, 0, 1.0), v(x * 2.2, -0.95, 1.15), ROPE));
  return mergeGeometries([
    bar(round, 0.085, v(0, 0, -2.6), v(0, 0, 1.05), WOOD), bar(round, 0.12, v(0, 0, 0.75), v(0, 0, 1.05), COAT[side]),
    part(round ? new THREE.SphereGeometry(0.22, 10, 6, 0, 6.3, 1.5, 1.6) : new THREE.BoxGeometry(0.44, 0.12, 0.44), ROPE, 0, -0.02, -2.6),
    ...ropes,
  ]);
}

const sackShape = (side: Side): THREE.BufferGeometry => mergeGeometries([
  part(side === 0 ? new THREE.SphereGeometry(0.34, 12, 9) : new RoundedBoxGeometry(0.58, 0.58, 0.58, 1, 0.08), SACK),
  part(side === 0 ? new THREE.ConeGeometry(0.15, 0.24, 8) : new THREE.BoxGeometry(0.2, 0.2, 0.2), WOOD_DARK, 0, 0.38, 0),
]);

interface Machine { side: Side; squad: number; group: THREE.Group; beam: THREE.Mesh; sack: THREE.Mesh; yaw: number; until: number }

/** The machines, the sacks in the air and a mark on the ground where each one
 *  is going to come down, which is all the warning anybody gets. */
export class Throwers {
  private readonly match: Match;
  private readonly machines: Machine[] = [];
  private readonly flying: THREE.InstancedMesh[] = [];
  private readonly rings: THREE.InstancedMesh;
  private readonly discs: THREE.InstancedMesh;
  private readonly d = new THREE.Object3D();

  constructor(scene: THREE.Scene, match: Match) {
    this.match = match;
    const paintwork = () => new THREE.MeshLambertMaterial({ vertexColors: true });
    for (const side of [0, 1] as const) {
      const shape = sackShape(side);
      for (const s of match.squads[side]) {
        if (!s.machine) continue;
        const group = new THREE.Group();
        const beam = new THREE.Mesh(beamShape(side), paintwork());
        const sack = new THREE.Mesh(shape, paintwork());
        const frame = new THREE.Mesh(frameShape(side), paintwork());
        beam.position.y = AXLE;
        beam.rotation.x = LOADED;
        sack.position.set(0, 0.3, -2.6);
        for (const o of [beam, sack, frame]) { o.castShadow = true; o.receiveShadow = true; }
        beam.add(sack);
        group.add(frame, beam);
        scene.add(group);
        this.machines.push({ side, squad: s.id, group, beam, sack, yaw: Math.atan2(s.fx, -s.fz), until: -1 });
      }
      const sacks = new THREE.InstancedMesh(shape, paintwork(), 8);
      sacks.castShadow = true;
      this.flying.push(sacks);
    }
    const mark = (g: THREE.BufferGeometry, color: number, opacity: number) => new THREE.InstancedMesh(g.rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest: false }), 16);
    this.rings = mark(new THREE.RingGeometry(SACK_SIZE - 0.16, SACK_SIZE, 36), 0xb8341b, 0.95);
    this.discs = mark(new THREE.CircleGeometry(SACK_SIZE - 0.16, 28), 0xb8341b, 0.35);
    for (const m of [...this.flying, this.rings, this.discs]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
  }

  update(dt: number): void {
    const { match, d } = this;
    for (const o of this.machines) {
      const s = match.squads[o.side][o.squad]!;
      const { x, z, load } = s.machine!;
      const mine = match.stones.find((t) => t.sack && t.side === o.side && match.time - t.from < 0.3 && Math.hypot(t.x0 - x, t.z0 - z) < 1);
      // It stays turned the way it threw for a moment, or it looks like a mistake.
      if (mine) { o.yaw = Math.atan2(mine.x - x, -(mine.z - z)); o.until = match.time + 1.5; }
      else if (match.time > o.until) o.yaw = turn(o.yaw, Math.atan2(s.fx, -s.fz), 1 - Math.exp(-dt * 2.5));
      o.group.position.set(x, match.terrain.height(x, z), -z);
      o.group.rotation.y = o.yaw;
      const down = Math.min(1, load / LOWER);
      const angle = mine ? THROWN : THROWN + (LOADED - THROWN) * down * down * (3 - 2 * down);
      o.beam.rotation.x += (angle - o.beam.rotation.x) * (1 - Math.exp(-dt * (mine ? 28 : 9)));
      o.sack.visible = load > SACK_EVERY * 0.4;
    }
    const n: [number, number] = [0, 0];
    let marks = 0;
    for (const s of match.stones) {
      if (!s.sack || marks >= 16 || n[s.side] >= 8) continue;
      const t = Math.min(1, (match.time - s.from) / (s.at - s.from));
      const x = s.x0 + (s.x - s.x0) * t;
      const z = s.z0 + (s.z - s.z0) * t;
      const from = match.terrain.height(s.x0, s.z0) + 4.2;
      const to = match.terrain.height(s.x, s.z) + 0.3;
      d.position.set(x, from + (to - from) * t + 4 * t * (1 - t) * Math.hypot(s.x - s.x0, s.z - s.z0) * 0.3, -z);
      d.rotation.set(t * 9, t * 3, 0);
      d.scale.setScalar(1.25);
      d.updateMatrix();
      this.flying[s.side]!.setMatrixAt(n[s.side]++, d.matrix);
      const [gx, gz] = match.terrain.grade(s.x, s.z);
      d.position.set(s.x, to - 0.2, -s.z);
      d.quaternion.setFromUnitVectors(UP, NORMAL.set(-gx, 1, gz).normalize());
      d.scale.setScalar(1);
      d.updateMatrix();
      this.rings.setMatrixAt(marks, d.matrix);
      // Fills up as it comes down.
      d.scale.setScalar(Math.max(0.05, t));
      d.updateMatrix();
      this.discs.setMatrixAt(marks++, d.matrix);
    }
    this.flying.forEach((m, i) => { m.count = n[i as Side]; m.instanceMatrix.needsUpdate = true; });
    for (const m of [this.rings, this.discs]) { m.count = marks; m.instanceMatrix.needsUpdate = true; }
  }
}

function turn(a: number, b: number, k: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
}
const UP = new THREE.Vector3(0, 1, 0);
const NORMAL = new THREE.Vector3();
