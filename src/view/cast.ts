import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Side } from '../sim/match.ts';
import { paint } from './ground.ts';
import { COAT, COAT_LIGHT, HAT, SKIN, TROUSERS } from './look.ts';

/**
 * The people who talk. Everybody exists in both countries except the reporter,
 * the porter and the pony, and both halves of a pair are the same person in
 * every way but shape: one is made of balls, the other of boxes.
 */
export type Name = 'general0' | 'general1' | 'minister0' | 'minister1' | 'reporter' | 'porter' | 'pony';
/** What somebody does with their arms and body. */
export type Act = 'idle' | 'point' | 'slam' | 'shrug' | 'salute' | 'wave' | 'sip' | 'hop' | 'faint' | 'nod' | 'no' | 'cheer' | 'sit' | 'bow' | 'stamp' | 'chew';

const INK = 0x1c1a18;
const mat = () => new THREE.MeshLambertMaterial({ vertexColors: true });
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) =>
  paint(new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z), c);
const ball = (r: number, x: number, y: number, z: number, c: number, sy = 1) =>
  paint(new THREE.SphereGeometry(r, 20, 14).scale(1, sy, 1).toNonIndexed().translate(x, y, z), c);
const tube = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: number) =>
  paint(new THREE.CylinderGeometry(r0, r1, h, 14).toNonIndexed().translate(x, y, z), c);
function one(parts: THREE.BufferGeometry[]): THREE.Mesh {
  for (const p of parts) p.deleteAttribute('uv');
  const m = new THREE.Mesh(mergeGeometries(parts), mat());
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** An arm in two pieces, so that it can point, shrug and hold a cup. */
interface Arm { shoulder: THREE.Group; elbow: THREE.Group }

export class Actor {
  readonly root = new THREE.Group();
  readonly name: Name;
  /** Everything above the hips. */
  protected readonly body = new THREE.Group();
  protected readonly head = new THREE.Group();
  private readonly mouth: THREE.Mesh;
  private readonly eyes: THREE.Mesh[] = [];
  private readonly brows: THREE.Mesh[] = [];
  private readonly arms: Arm[] = [];
  private readonly legs: THREE.Group[] = [];
  private act: Act = 'idle';
  private since = 0;
  private blink = 1;
  private step = 0;
  private open = 0;
  /** Set by whoever makes the voice, 0 to 1. */
  loud = 0;
  /** 1 is furious, -1 is sorry. */
  mood = 0;
  sitting = false;
  yaw = 0;
  /** Where they are walking, or null. */
  private walk: { x: number; z: number; then: number } | null = null;
  /** Up and down, for the set to put them on a chair or a hill. */
  floor: (x: number, z: number) => number = () => 0;

  constructor(name: Name, rank = 0) {
    this.name = name;
    this.root.add(this.body);
    this.body.add(this.head);
    this.mouth = one([ball(0.075, 0, 0, 0, 0x4a1a16)]);
    if (name === 'pony') this.pony(rank);
    else this.person(name);
  }

  private person(name: Name): void {
    const side = (name.endsWith('1') ? 1 : 0) as Side;
    const square = side === 1;
    const role = name.replace(/\d/, '') as 'general' | 'minister' | 'reporter' | 'porter';
    const coat = { general: COAT[side], minister: TROUSERS[side], reporter: 0xc98a2b, porter: 0x8b7a5e }[role];
    const skin = { general: SKIN[2], minister: SKIN[1], reporter: SKIN[3], porter: SKIN[2] }[role]!;
    const wide = { general: 0.62, minister: 0.4, reporter: 0.38, porter: 0.36 }[role];
    const solid = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) =>
      square ? box(w, h, d, x, y, z, c) : paint(new THREE.SphereGeometry(0.5, 20, 14).scale(w, h, d).toNonIndexed().translate(x, y, z), c);
    // The body, from the hips up.
    const parts: THREE.BufferGeometry[] = [];
    if (role === 'general') {
      parts.push(solid(1.36, 1.3, 1.15, 0, 0.55, 0, coat));
      for (let i = 0; i < 12; i++) {
        const x = -0.36 + (i % 4) * 0.24;
        const row = Math.floor(i / 4);
        parts.push(box(0.12, 0.17, 0.05, x, 0.9 - row * 0.22, square ? 0.59 : 0.5 - Math.abs(x) * 0.25 + row * 0.045, [0xf0c33c, 0xf6f3e8, 0xe24b2c][(i + row) % 3]!));
      }
      // Shoulder boards with fringe, as wide as the job.
      for (const x of [-0.62, 0.62]) parts.push(solid(0.4, 0.14, 0.44, x, 0.98, 0, 0xf0c33c));
    } else {
      parts.push(square ? box(wide * 2, 1.05, 0.55, 0, 0.5, 0, coat) : paint(new THREE.CapsuleGeometry(wide, 0.42, 8, 18).toNonIndexed().translate(0, 0.5, 0), coat));
      if (role === 'minister') {
        // A shirt, a tie as long as a speech and a chain of office.
        const at = square ? 0.28 : 0.37;
        parts.push(box(0.26, 0.5, 0.04, 0, 0.76, at, 0xf6f3e8), box(0.09, 0.62, 0.05, 0, 0.66, at + 0.02, COAT_LIGHT[side]));
        for (let i = 0; i < 9; i++) {
          const t = (i / 8 - 0.5) * 2;
          parts.push(ball(0.05, t * 0.32, 0.62 + t * t * 0.34, at + 0.05 - Math.abs(t) * 0.12, 0xf0c33c));
        }
      }
      if (role === 'reporter') parts.push(box(0.5, 0.09, 0.44, 0, 1.03, 0, 0x7a4a1c), box(0.2, 0.28, 0.04, 0, 0.72, 0.4, 0xf6f3e8));
      if (role === 'porter') {
        // A basket nearly as big as the porter, with a teapot on top.
        parts.push(tube(0.42, 0.3, 0.95, 0, 0.7, -0.62, 0xb98a4e), tube(0.45, 0.45, 0.07, 0, 1.16, -0.62, 0x8a6232), ball(0.27, 0, 1.4, -0.62, 0xd9c7a0, 0.8),
          tube(0.05, 0.08, 0.3, 0.3, 1.42, -0.62, 0xd9c7a0), ball(0.07, 0, 1.64, -0.62, 0xd9c7a0));
        for (const x of [-0.27, 0.27]) parts.push(box(0.07, 0.85, 0.06, x, 0.68, 0.34, 0x6b4a26));
      }
    }
    this.body.add(one(parts));
    this.body.position.y = 0.85;

    // The head turns about the neck.
    const r = role === 'general' ? 0.42 : 0.37;
    const face: THREE.BufferGeometry[] = [square ? box(r * 1.8, r * 1.9, r * 1.65, 0, r, 0, skin) : ball(r, 0, r, 0, skin, 1.06)];
    const front = square ? r * 0.83 : r * 0.94;
    // A nose of the same make as the rest.
    face.push(square ? box(0.12, 0.17, 0.16, 0, r * 0.92, front + 0.04, skin) : ball(0.09, 0, r * 0.92, front + 0.03, skin));
    if (role === 'general') {
      // One mustache, issued to both armies.
      face.push(...[-1, 1].map((k) => paint(new THREE.CapsuleGeometry(0.055, 0.2, 4, 8).rotateZ(k * 1.15).toNonIndexed().translate(k * 0.14, r * 0.66, front + 0.05), 0x4a3524)));
      const tall = [[0.5, 0.36, 0.42], [0.4, 0.34, 0.76], [0.28, 0.28, 1.05]] as const;
      tall.forEach(([w, h, y], i) => face.push(solid(w * 2, h * (square ? 1 : 1.5), w * 1.9, 0, r + y, 0, i === 2 ? HAT[side] : COAT_LIGHT[side])));
      face.push(box(r * 1.9, 0.06, 0.34, 0, r + 0.22, front + 0.05, INK), ball(0.09, 0, r + 0.44, front + 0.1, 0xf0c33c));
    }
    if (role === 'minister') {
      // Hair that has moved to the sides, and glasses for reading borders.
      for (const x of [-1, 1]) {
        face.push(solid(0.18, 0.34, 0.5, x * r * 0.96, r * 1.05, -0.05, 0xb9b5ad));
        face.push(paint(new THREE.TorusGeometry(0.115, 0.018, 6, square ? 4 : 18).rotateZ(square ? Math.PI / 4 : 0).toNonIndexed().translate(x * 0.15, r * 1.2, front + 0.1), INK));
      }
      face.push(box(0.09, 0.02, 0.02, 0, r * 1.22, front + 0.1, INK));
      face.push(...(square ? [box(0.86, 0.06, 0.86, 0, r * 1.95, 0, INK), box(0.52, 0.5, 0.52, 0, r * 1.95 + 0.26, 0, INK)]
        : [tube(0.46, 0.46, 0.06, 0, r * 1.95, 0, INK), ball(0.31, 0, r * 1.95 + 0.05, 0, INK, 1.1)]));
    }
    if (role === 'reporter') {
      face.push(ball(r * 1.08, 0, r * 1.18, -0.07, 0x2a2320, 1.02), ball(0.16, 0, r * 2.2, -0.12, 0x2a2320));
      face.push(paint(new THREE.TorusGeometry(r * 1.14, 0.035, 6, 20, Math.PI).toNonIndexed().translate(0, r * 1.1, 0), 0x33363a));
      for (const x of [-1, 1]) face.push(ball(0.11, x * r * 1.12, r, 0, 0x33363a));
      face.push(ball(r * 0.99, 0, r * 0.99, 0.045, skin, 1));
    }
    if (role === 'porter') {
      face.push(tube(0.3, 0.4, 0.24, 0, r * 1.95, 0, 0xb5452f), box(0.1, 0.03, 0.62, 0, r * 1.45, 0.12, 0xb5452f), ball(0.07, 0, r * 2.3, 0, 0xf0c33c));
    }
    this.head.add(one(face));
    this.head.position.y = role === 'general' ? 1.08 : 1.02;
    for (const x of [-1, 1]) {
      const eye = one([ball(0.075, 0, 0, 0, 0xffffff, 1.15), ball(0.042, 0, 0, 0.05, INK)]);
      eye.castShadow = false;
      eye.position.set(x * 0.15, r * 1.2, front + 0.005);
      this.head.add(eye);
      this.eyes.push(eye);
      const brow = one([box(0.17, 0.045, 0.06, 0, 0, 0, role === 'minister' ? 0x8f8b84 : 0x2f241b)]);
      brow.position.set(x * 0.15, r * 1.2 + 0.14, front + 0.05);
      this.head.add(brow);
      this.brows.push(brow);
    }
    this.mouth.position.set(0, r * 0.42, front - (square ? 0 : 0.045));
    this.head.add(this.mouth);

    // Arms and what is in them.
    const reach = role === 'general' ? 0.74 : wide + 0.09;
    for (const x of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(x * reach, role === 'general' ? 0.86 : 0.84, 0);
      const elbow = new THREE.Group();
      elbow.position.y = -0.36;
      shoulder.add(one([square ? box(0.19, 0.42, 0.21, 0, -0.18, 0, coat) : paint(new THREE.CapsuleGeometry(0.105, 0.3, 4, 10).toNonIndexed().translate(0, -0.18, 0), coat)]), elbow);
      const lower = [square ? box(0.17, 0.36, 0.19, 0, -0.16, 0, coat) : paint(new THREE.CapsuleGeometry(0.092, 0.26, 4, 10).toNonIndexed().translate(0, -0.16, 0), coat),
        square ? box(0.17, 0.17, 0.17, 0, -0.4, 0, skin) : ball(0.105, 0, -0.4, 0, skin)];
      if (role === 'reporter' && x === 1) lower.push(tube(0.03, 0.03, 0.26, 0, -0.42, 0.12, 0x33363a), ball(0.09, 0, -0.27, 0.12, 0x1a1a1a), box(0.2, 0.12, 0.2, 0, -0.38, 0.12, 0xe24b2c));
      if (role === 'minister' && x === 1) lower.push(tube(0.05, 0.05, 0.2, 0, -0.52, 0.05, 0x6b4a26), box(0.22, 0.1, 0.22, 0, -0.64, 0.05, INK));
      if (role === 'general' && x === -1) lower.push(tube(0.1, 0.075, 0.13, 0, -0.42, 0.14, 0xffffff));
      elbow.add(one(lower));
      this.body.add(shoulder);
      this.arms.push({ shoulder, elbow });
    }
    for (const x of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(x * 0.2, 0.85, 0);
      leg.add(one([square ? box(0.26, 0.66, 0.28, 0, -0.36, 0, TROUSERS[side]) : paint(new THREE.CapsuleGeometry(0.13, 0.48, 4, 10).toNonIndexed().translate(0, -0.36, 0), role === 'porter' || role === 'reporter' ? 0x4d463c : TROUSERS[side]),
        square ? box(0.28, 0.18, 0.44, 0, -0.76, 0.07, INK) : ball(0.17, 0, -0.74, 0.07, INK, 0.7)]));
      this.root.add(leg);
      this.legs.push(leg);
    }
  }

  /** It started out carrying tea. Every promotion comes with a hat. */
  private pony(rank: number): void {
    const hide = 0x9a6b42;
    const dark = 0x4f3420;
    const parts = [
      paint(new THREE.CapsuleGeometry(0.42, 0.75, 8, 18).rotateX(Math.PI / 2).toNonIndexed().translate(0, 0.35, 0), hide),
      paint(new THREE.CapsuleGeometry(0.24, 0.5, 6, 14).rotateX(0.65).toNonIndexed().translate(0, 0.78, 0.68), hide),
      // A mane that nobody has combed.
      ...[0, 1, 2, 3, 4].map((i) => ball(0.13, (i % 2 ? 1 : -1) * 0.05, 0.72 + i * 0.12, 0.42 + i * 0.09, dark)),
    ];
    // The blanket of whichever ministry is paying. It is the same gray one.
    parts.push(paint(new THREE.CylinderGeometry(0.46, 0.46, 0.62, 18, 1, true, -1.7, 3.4).rotateZ(Math.PI / 2).rotateY(Math.PI / 2).rotateX(0).toNonIndexed().translate(0, 0.36, 0), 0xd8d2c2));
    for (let i = 0; i < Math.min(8, rank * 2); i++) {
      parts.push(box(0.05, 0.13, 0.1, i % 2 ? 0.44 : -0.44, 0.5, -0.2 + Math.floor(i / 2) * 0.13, [0xf0c33c, 0xe24b2c][Math.floor(i / 2) % 2]!));
      parts.push(ball(0.055, (i % 2 ? 1 : -1) * 0.1, 0.42 + Math.floor(i / 2) * 0.12, 0.86, 0xf0c33c));
    }
    this.body.add(one(parts));
    this.body.position.y = 0.75;
    const face = [
      paint(new THREE.CapsuleGeometry(0.21, 0.26, 6, 14).rotateX(Math.PI / 2 - 0.35).toNonIndexed().translate(0, 0.05, 0.16), hide),
      paint(new THREE.SphereGeometry(0.19, 14, 10).toNonIndexed().translate(0, -0.05, 0.36), 0xc9a37c),
      ball(0.035, -0.07, 0.0, 0.53, INK), ball(0.035, 0.07, 0.0, 0.53, INK),
      ball(0.13, 0, 0.27, 0.08, dark),
    ];
    for (const x of [-1, 1]) face.push(paint(new THREE.ConeGeometry(0.08, 0.26, 8).rotateZ(-x * 0.25).toNonIndexed().translate(x * 0.15, 0.34, -0.02), hide));
    if (rank > 0) {
      // One more story on the hat each time.
      const y = 0.33;
      face.push(tube(0.3, 0.3, 0.05, 0, y, 0.02, INK));
      for (let i = 0; i < Math.min(5, rank); i++) face.push(tube(0.21 - i * 0.025, 0.23 - i * 0.025, 0.15, 0, y + 0.1 + i * 0.15, 0.02, i % 2 ? 0xf6f3e8 : 0x5b6470));
      face.push(ball(0.07 + rank * 0.008, 0, y + 0.12 + Math.min(5, rank) * 0.15, 0.02, 0xf0c33c));
    }
    this.head.add(one(face));
    this.head.position.set(0, 1.1, 0.92);
    for (const x of [-1, 1]) {
      const eye = one([ball(0.065, 0, 0, 0, 0xffffff), ball(0.045, 0.018 * x, 0, 0.03, INK)]);
      eye.position.set(x * 0.165, 0.13, 0.25);
      eye.rotation.y = x * 0.6;
      this.head.add(eye);
      this.eyes.push(eye);
    }
    this.mouth.position.set(0, -0.15, 0.46);
    this.head.add(this.mouth);
    for (const [x, z] of [[-0.24, 0.42], [0.24, 0.42], [-0.24, -0.42], [0.24, -0.42]] as const) {
      const leg = new THREE.Group();
      leg.position.set(x, 0.85, z);
      leg.add(one([tube(0.11, 0.09, 0.72, 0, -0.38, 0, hide), tube(0.11, 0.12, 0.14, 0, -0.78, 0, INK)]));
      this.root.add(leg);
      this.legs.push(leg);
    }
    const tail = one([paint(new THREE.CapsuleGeometry(0.08, 0.5, 4, 10).rotateX(-0.5).toNonIndexed().translate(0, 0.2, -0.92), dark)]);
    this.body.add(tail);
  }

  put(x: number, z: number, yaw: number): void {
    this.root.position.set(x, this.floor(x, z), z);
    this.yaw = yaw;
    this.root.rotation.y = yaw;
    this.walk = null;
  }

  go(x: number, z: number, then: number): void { this.walk = { x, z, then }; }

  /** Everybody arrives before the next line. */
  hurry(): void { if (this.walk) this.put(this.walk.x, this.walk.z, this.walk.then); }

  do(act: Act): void {
    this.act = act;
    this.since = 0;
    this.sitting = act === 'sit' || (this.sitting && act !== 'faint');
  }

  update(dt: number, time: number): void {
    this.since += dt;
    const t = this.since;
    const seed = this.name.length * 1.7 + (this.name.endsWith('1') ? 0.9 : 0);
    const k = 1 - Math.exp(-dt * 11);
    let face = this.yaw;
    let pace = 0;
    if (this.walk) {
      const dx = this.walk.x - this.root.position.x;
      const dz = this.walk.z - this.root.position.z;
      const d = Math.hypot(dx, dz);
      pace = this.name === 'pony' ? 1.7 : 1.35;
      if (d < 0.06) { this.yaw = face = this.walk.then; this.walk = null; pace = 0; } else {
        face = Math.atan2(dx, dz);
        const s = Math.min(d, pace * dt);
        this.root.position.x += (dx / d) * s;
        this.root.position.z += (dz / d) * s;
      }
      this.root.position.y = this.floor(this.root.position.x, this.root.position.z);
    }
    let turn = (face - this.root.rotation.y) % (Math.PI * 2);
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    this.root.rotation.y += turn * (1 - Math.exp(-dt * 7));
    this.step += pace * dt * 5.2;

    // Talking moves more than the mouth.
    this.open += (this.loud - this.open) * (1 - Math.exp(-dt * 24));
    const talk = this.open;
    this.mouth.scale.set(1.1 - talk * 0.25, 0.22 + talk * 1.15, 0.6);
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = 1.4 + ((time * 7.3 + seed) % 1) * 2.8;
    for (const e of this.eyes) e.scale.y = this.blink < 0 || this.act === 'faint' ? 0.12 : 1;
    this.brows.forEach((b, i) => {
      const s = i === 0 ? -1 : 1;
      b.rotation.z = s * this.mood * 0.45;
      b.position.y = b.userData.y ??= b.position.y;
      b.position.y = b.userData.y + (this.mood < 0 ? 0.03 : -this.mood * 0.025) + talk * 0.03;
    });

    let lean = Math.sin(time * 1.5 + seed) * 0.012 + talk * 0.05;
    let sway = 0;
    let nod = Math.sin(time * 1.1 + seed) * 0.03 + talk * 0.1;
    let shake = Math.sin(time * 0.6 + seed) * 0.07;
    let up = 0;
    // Shoulder and elbow, forward and sideways. Left arm, then right.
    let a = [0.06, 0.1, 0.35];
    let b = [0.06, 0.1, 0.35];
    if (this.name.startsWith('general')) a = [0.75, 0.15, 1.35];
    if (this.name === 'reporter') b = [1.05, -0.12, 1.75];
    const beat = Math.sin(time * 6 + seed) * talk;
    if (talk > 0.05 && this.name !== 'reporter') { b[0]! += 0.45 + beat * 0.25; b[2]! += 0.7; }
    const once = (from: number, to: number) => THREE.MathUtils.smoothstep(t, from, to);
    switch (this.act) {
      case 'point': { const p = once(0, 0.25); b = [1.5 * p, 0.05, 0.05]; lean += 0.12 * p; break; }
      case 'slam': {
        const p = t % 1.1;
        const h = p < 0.4 ? p / 0.4 : Math.max(0, 1 - (p - 0.4) * 9);
        a = [0.7 + h * 1.4, 0.1, 0.9]; b = [0.7 + h * 1.4, 0.1, 0.9]; lean += 0.2 - h * 0.2; break;
      }
      case 'stamp': {
        const p = t % 1.3;
        const h = p < 0.5 ? p / 0.5 : Math.max(0, 1 - (p - 0.5) * 9);
        b = [0.85 + h * 1.3, 0.05, 0.5]; lean += 0.12; nod += 0.2; break;
      }
      case 'shrug': { const p = Math.sin(Math.min(1, t / 1.3) * Math.PI); a = [0.3, 0.45 * p + 0.1, 1.5 * p]; b = [0.3, 0.45 * p + 0.1, 1.5 * p]; up += p * 0.05; sway = 0.06 * p; shake += 0.25 * p; break; }
      case 'salute': { const p = once(0, 0.2) - once(1.7, 2); b = [1.3 * p, 0.9 * p, 2.15 * p]; lean -= 0.08 * p; break; }
      case 'wave': b = [2.7, 0.35 + Math.sin(time * 9) * 0.35, 0.3]; break;
      case 'cheer': a = [2.8 + Math.sin(time * 10) * 0.2, 0.3, 0.2]; b = [2.8 - Math.sin(time * 10) * 0.2, 0.3, 0.2]; up += Math.abs(Math.sin(time * 6)) * 0.12; break;
      case 'sip': { const p = once(0.1, 0.5) - once(1.9, 2.3); a = [1.05 + 0.35 * p, -0.15 * p, 1.35 + 0.75 * p]; nod -= 0.25 * p; break; }
      case 'hop': up += Math.max(0, Math.sin(time * 8)) * 0.22; break;
      case 'nod': nod += Math.max(0, Math.sin(time * 7)) * 0.3; break;
      case 'no': shake += Math.sin(time * 8) * 0.45; break;
      case 'bow': { const p = Math.sin(Math.min(1, t / 1.8) * Math.PI); lean += 0.75 * p; nod += 0.3 * p; break; }
      case 'chew': { const c = Math.max(0, Math.sin(time * 9)); this.mouth.scale.y = 0.25 + c * 0.5; nod += 0.12 + Math.sin(time * 4.5) * 0.04; break; }
      default: break;
    }
    const down = this.act === 'faint' ? once(0.35, 0.8) : 0;
    if (this.act === 'faint') { sway += Math.sin(t * 20) * 0.06 * (1 - down); a = [0.2, 1.2, 0.2]; b = [0.2, 1.2, 0.2]; }
    this.root.rotation.x += (-down * 1.45 - this.root.rotation.x) * (down ? 1 : k);

    if (this.legs.length === 4) {
      // A pony keeps three feet on the ground when it stands.
      this.legs.forEach((l, i) => { l.rotation.x += (Math.sin(this.step * 1.4 + (i === 0 || i === 3 ? 0 : Math.PI)) * (pace ? 0.5 : 0) - l.rotation.x) * k; });
      this.body.position.y = 0.75 + up + (pace ? Math.abs(Math.sin(this.step * 1.4)) * 0.04 : 0);
      this.body.rotation.x = 0;
      if (this.act === 'cheer') this.body.rotation.x = -0.25;
    } else {
      const seat = this.sitting ? 1 : 0;
      this.legs.forEach((l, i) => {
        const swing = pace ? Math.sin(this.step + i * Math.PI) * 0.55 : 0;
        l.rotation.x += ((seat ? -1.45 : swing) - l.rotation.x) * k;
      });
      this.body.position.y = 0.85 + up + (pace ? Math.abs(Math.sin(this.step)) * 0.05 : 0);
      for (const l of this.legs) l.position.y = 0.85 + up;
      this.body.rotation.x += (lean + (pace ? 0.06 : 0) - this.body.rotation.x) * k;
      this.body.rotation.z += (sway - this.body.rotation.z) * k;
      if (pace) { const s = Math.sin(this.step) * 0.5; a = [a[0]! - s * 0.7, a[1]!, a[2]!]; b = [b[0]! + s * 0.7, b[1]!, b[2]!]; }
      [a, b].forEach((w, i) => {
        const { shoulder, elbow } = this.arms[i]!;
        const s = i === 0 ? -1 : 1;
        shoulder.rotation.x += (-w[0]! - shoulder.rotation.x) * k;
        shoulder.rotation.z += (s * w[1]! - shoulder.rotation.z) * k;
        elbow.rotation.x += (-w[2]! - elbow.rotation.x) * k;
      });
    }
    this.head.rotation.x += (nod - this.head.rotation.x) * k;
    this.head.rotation.y += (shake - this.head.rotation.y) * k;
  }

  dispose(): void {
    this.root.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
  }
}
