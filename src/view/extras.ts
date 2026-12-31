import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Match, Side } from '../sim/match.ts';
import { CAMP } from '../sim/valley.ts';
import { paint } from './ground.ts';
import { COAT, COAT_LIGHT, HAT, SKIN } from './look.ts';

/**
 * The people the war is for: a general in an armchair on each side and one
 * television crew. They stand outside the field and touch nothing. Both
 * generals are the same man in every way but shape.
 */
export class Extras {
  private readonly match: Match;
  private readonly generals: THREE.Group[] = [];
  private readonly arms: THREE.Mesh[] = [];
  private readonly mood = [0, 0];
  private readonly crew = new THREE.Group();
  private readonly lens = new THREE.Group();
  private aim = { x: 0, z: 14 };
  private last = 0;
  /** How far up the generals sit. */
  private chairZ = 11;

  constructor(scene: THREE.Scene, match: Match) {
    this.match = match;
    const valley = match.terrain.kind === 'valley';
    if (valley) this.chairZ = CAMP.z + 7;
    for (const side of [0, 1] as const) {
      const g = this.general(side);
      const x = (side === 0 ? -1 : 1) * (match.terrain.half + (valley ? -1 : 2.4));
      g.position.set(x, match.terrain.height(x, this.chairZ), -this.chairZ);
      g.rotation.y = side === 0 ? Math.PI / 2 - 0.75 : -Math.PI / 2 + 0.75;
      this.generals.push(g);
      scene.add(g);
    }
    this.makeCrew();
    // In the valley television has climbed the rock beside the middle pass.
    const [cx, cz] = valley ? [5, 34] : [3.2, -1.9];
    this.crew.position.set(cx, match.terrain.height(cx, cz), -cz);
    scene.add(this.crew);
  }

  private general(side: Side): THREE.Group {
    const g = new THREE.Group();
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) =>
      paint(new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z), c);
    const ball = (r: number, x: number, y: number, z: number, c: number) =>
      paint(new THREE.SphereGeometry(r, 14, 10).toNonIndexed().translate(x, y, z), c);
    const chair = 0x7b3f2b;
    const parts = [
      box(1.7, 0.5, 1.4, 0, 0.4, 0, chair), box(1.7, 1.6, 0.35, 0, 1.1, -0.6, chair),
      box(0.34, 0.9, 1.4, -0.85, 0.65, 0, chair), box(0.34, 0.9, 1.4, 0.85, 0.65, 0, chair),
      // A side table with the general's tea.
      box(0.7, 0.08, 0.7, 1.6, 0.8, 0.2, 0xd9c7a0), box(0.1, 0.8, 0.1, 1.6, 0.4, 0.2, 0x6b5a3c),
      box(0.22, 0.2, 0.22, 1.6, 0.94, 0.2, 0xffffff),
      // Trousers and boots that have never been anywhere.
      box(0.3, 0.3, 0.8, -0.25, 0.85, 0.55, COAT[side]), box(0.3, 0.3, 0.8, 0.25, 0.85, 0.55, COAT[side]),
      box(0.32, 0.5, 0.36, -0.25, 0.5, 0.95, 0x1c1a18), box(0.32, 0.5, 0.36, 0.25, 0.5, 0.95, 0x1c1a18),
    ];
    const coat = COAT[side];
    parts.push(side === 0
      ? paint(new THREE.SphereGeometry(0.68, 16, 12).toNonIndexed().translate(0, 1.35, 0.05), coat)
      : box(1.25, 1.2, 0.9, 0, 1.4, 0.05, coat));
    // More medals than chest.
    for (let i = 0; i < 12; i++) {
      parts.push(box(0.12, 0.16, 0.06, -0.42 + (i % 4) * 0.28, 1.72 - Math.floor(i / 4) * 0.23, side === 0 ? 0.66 - Math.abs((i % 4) - 1.5) * 0.09 : 0.54,
        [0xf0c33c, 0xf6f3e8, 0xe24b2c][i % 3]!));
    }
    parts.push(side === 0 ? ball(0.36, 0, 2.2, 0.1, SKIN[2]) : box(0.64, 0.64, 0.6, 0, 2.25, 0.1, SKIN[2]));
    for (const x of [-0.13, 0.13]) parts.push(ball(0.055, x, 2.28, 0.42, 0x1c1c1c));
    parts.push(box(0.5, 0.11, 0.1, 0, 2.08, 0.44, 0x4a3524));
    // A hat with room for ambition.
    if (side === 0) {
      parts.push(ball(0.46, 0, 2.62, 0.05, COAT_LIGHT[0]), ball(0.36, 0, 3.05, 0.05, COAT_LIGHT[0]), ball(0.24, 0, 3.4, 0.05, HAT[0]));
    } else {
      parts.push(box(0.8, 0.4, 0.75, 0, 2.72, 0.05, COAT_LIGHT[1]), box(0.62, 0.4, 0.6, 0, 3.1, 0.05, COAT_LIGHT[1]), box(0.44, 0.3, 0.42, 0, 3.44, 0.05, HAT[1]));
    }
    const body = new THREE.Mesh(merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true }));
    body.castShadow = true;
    g.add(body);
    // The arm that gives the orders, with a megaphone on the end of it.
    const arm = new THREE.Mesh(merge([
      box(0.22, 0.22, 0.8, 0, 0, 0.35, coat),
      paint(new THREE.CylinderGeometry(0.32, 0.1, 0.6, 12).rotateX(Math.PI / 2).toNonIndexed().translate(0, 0.05, 1.0), 0xf6f3e8),
    ]), new THREE.MeshLambertMaterial({ vertexColors: true }));
    arm.position.set(side === 0 ? 0.6 : -0.7, 1.8, 0.2);
    arm.castShadow = true;
    g.add(arm);
    this.arms.push(arm);
    g.scale.setScalar(1.15);
    return g;
  }

  private makeCrew(): void {
    const c = 0x6d7177;
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, col: number) =>
      paint(new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z), col);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const legs = [0, 1, 2].map((i) => paint(
      new THREE.CylinderGeometry(0.04, 0.04, 1.7, 5).toNonIndexed().translate(0, -0.85, 0).rotateX(0.3).rotateY((i * Math.PI * 2) / 3).translate(0, 1.7, 0), 0x2a2a2a));
    this.crew.add(new THREE.Mesh(merge(legs), mat));
    const operator = merge([
      box(0.55, 0.75, 0.4, 0, 1.05, 0, c), box(0.22, 0.65, 0.25, -0.15, 0.33, 0, 0x33363a), box(0.22, 0.65, 0.25, 0.15, 0.33, 0, 0x33363a),
      paint(new THREE.SphereGeometry(0.24, 12, 9).toNonIndexed().translate(0, 1.65, 0), SKIN[1]),
      box(0.62, 0.1, 0.3, 0, 1.75, 0, 0x22252a), box(0.14, 0.24, 0.2, -0.28, 1.65, 0, 0x22252a), box(0.14, 0.24, 0.2, 0.28, 1.65, 0, 0x22252a),
    ]);
    const camera = merge([
      box(0.45, 0.5, 0.95, 0, 0, 0, 0x22252a), box(0.3, 0.3, 0.3, 0, 0, 0.6, 0x111111), box(0.12, 0.12, 0.5, 0, 0.36, 0, 0x22252a),
      paint(new THREE.SphereGeometry(0.07, 8, 6).toNonIndexed().translate(0.15, 0.32, 0.4), 0xff2a1a),
    ]);
    const o = new THREE.Mesh(operator, mat);
    o.position.set(0, 0, -0.95);
    const k = new THREE.Mesh(camera, mat);
    k.position.y = 1.85;
    this.lens.add(o, k);
    this.crew.add(this.lens);
    for (const m of [o, k]) m.castShadow = true;
  }

  /** The camera always finds whoever fell last. */
  react(): void {
    // On the air it films the place it has said it would.
    if (this.match.show) { this.aim = this.match.show.at; return; }
    for (const e of this.match.events) if (e.kind === 'topple' || e.kind === 'faceplant') this.aim = { x: e.x, z: e.z };
  }

  update(dt: number, time: number): void {
    const gained = this.match.gained;
    const pace = dt > 0 ? (gained - this.last) / dt : 0;
    this.last = gained;
    this.generals.forEach((g, side) => {
      const good = (side === 0 ? pace : -pace) * 6;
      this.mood[side]! += (THREE.MathUtils.clamp(good, -1, 1) - this.mood[side]!) * Math.min(1, dt * 1.5);
      const mood = this.mood[side]!;
      const x = g.position.x;
      // Winning, he bounces in his chair. Losing, he shouts harder.
      g.position.y = this.match.terrain.height(x, this.chairZ) + Math.max(0, mood) * Math.abs(Math.sin(time * 7)) * 0.3;
      this.arms[side]!.rotation.x = -0.25 + Math.sin(time * (3 + Math.max(0, -mood) * 9) + side) * (0.12 + Math.max(0, -mood) * 0.3);
    });
    const p = this.crew.position;
    const want = Math.atan2(this.aim.x - p.x, -this.aim.z - p.z);
    let d = (want - this.lens.rotation.y) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    this.lens.rotation.y += d * Math.min(1, dt * 4);
  }
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  for (const p of parts) p.deleteAttribute('uv');
  return mergeGeometries(parts);
}
