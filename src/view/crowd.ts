import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Arm, Fighter, Match, Side } from '../sim/match.ts';
import { BUILD } from '../sim/tuning.ts';
import { paint } from './ground.ts';
import { Ponies, SADDLE, Throwers } from './heavy.ts';
import { BEHIND, COAT, COAT_LIGHT, HAT, SKIN, TROUSERS } from './look.ts';
import { newGrip, swing as swingArms, weaponShape, type Grip } from './weapons.ts';

/** Bigger than the bodies the match counts, so faces read from the camera.
 *  Shoulders overlap a little in a crush, which is what a crush looks like. */
const GIRTH = 1.08;
const HIP = 0.42;

const plain = (g: THREE.BufferGeometry, color: number) => {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute('uv');
  return paint(n, color);
};
const at = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z);

function bodyShape(side: Side): THREE.BufferGeometry {
  // Origin at the hips, facing +z.
  if (side === 0) {
    const belly = new THREE.SphereGeometry(0.46, 16, 12).scale(1, 0.95, 0.92);
    const roll = new THREE.TorusGeometry(0.4, 0.1, 8, 18).rotateX(Math.PI / 2);
    return mergeGeometries([
      plain(at(belly, 0, 0.34, 0), 0xffffff),
      plain(at(roll, 0, 0.12, 0), 0xe2e2e2),
      plain(at(new THREE.SphereGeometry(0.05, 6, 5), 0, 0.5, 0.42), 0x333333),
      plain(at(new THREE.SphereGeometry(0.05, 6, 5), 0, 0.3, 0.43), 0x333333),
    ]);
  }
  return mergeGeometries([
    plain(at(new RoundedBoxGeometry(0.86, 0.84, 0.66, 2, 0.07), 0, 0.36, 0), 0xffffff),
    plain(at(new THREE.BoxGeometry(0.9, 0.12, 0.7), 0, 0.14, 0), 0xd8d8d8),
    plain(at(new THREE.BoxGeometry(0.16, 0.16, 0.05), -0.2, 0.5, 0.34), 0xd0d0d0),
    plain(at(new THREE.BoxGeometry(0.16, 0.16, 0.05), 0.2, 0.5, 0.34), 0xd0d0d0),
  ]);
}

function headShape(side: Side): THREE.BufferGeometry {
  const skull = side === 0
    ? new THREE.SphereGeometry(0.27, 14, 12)
    : new RoundedBoxGeometry(0.48, 0.48, 0.46, 2, 0.08);
  const parts = [plain(at(skull, 0, 0.22, 0), 0xffffff)];
  for (const x of [-0.1, 0.1]) {
    parts.push(plain(at(new THREE.SphereGeometry(0.052, 8, 6), x, 0.26, 0.235), 0x1c1c1c));
    // Brows slope the same way on both sides. Everyone here is cross.
    const brow = new THREE.BoxGeometry(0.12, 0.028, 0.04).rotateZ(x > 0 ? 0.35 : -0.35);
    parts.push(plain(at(brow, x * 1.05, 0.345, 0.225), 0x3a2b20));
  }
  parts.push(plain(at(new THREE.SphereGeometry(0.06, 8, 6), 0, 0.19, 0.265), 0xf2b8a0));
  parts.push(plain(at(new THREE.BoxGeometry(0.13, 0.03, 0.03), 0, 0.1, 0.235), 0x5a2a22));
  return mergeGeometries(parts);
}

function hatShape(side: Side): THREE.BufferGeometry {
  // Origin at the crown of the head.
  if (side === 0) {
    return mergeGeometries([
      plain(at(new THREE.SphereGeometry(0.285, 14, 8, 0, 6.3, 0, Math.PI / 2).scale(1, 0.95, 1), 0, -0.13, 0), COAT[0]),
      plain(at(new THREE.TorusGeometry(0.27, 0.055, 8, 16).rotateX(Math.PI / 2), 0, -0.12, 0), HAT[0]),
      plain(at(new THREE.SphereGeometry(0.135, 10, 8), 0, 0.22, 0), HAT[0]),
    ]);
  }
  return mergeGeometries([
    plain(at(new RoundedBoxGeometry(0.5, 0.34, 0.48, 1, 0.04), 0, 0.06, 0), HAT[1]),
    plain(at(new THREE.BoxGeometry(0.54, 0.09, 0.52), 0, -0.1, 0), COAT[1]),
    plain(at(new THREE.BoxGeometry(0.54, 0.035, 0.52), 0, 0.24, 0), COAT[1]),
  ]);
}

function armShape(side: Side): THREE.BufferGeometry {
  // Origin at the shoulder, hanging down.
  const sleeve = side === 0
    ? new THREE.CapsuleGeometry(0.125, 0.26, 4, 9)
    : new RoundedBoxGeometry(0.23, 0.46, 0.23, 1, 0.04);
  return mergeGeometries([
    plain(at(sleeve, 0, -0.2, 0), 0xffffff),
    plain(at(new THREE.SphereGeometry(0.14, 9, 7), 0, -0.48, 0), 0x4a4a4a),
  ]);
}

function legShape(side: Side): THREE.BufferGeometry {
  const shin = side === 0
    ? new THREE.CapsuleGeometry(0.13, 0.16, 4, 8)
    : new THREE.BoxGeometry(0.26, 0.36, 0.26);
  return mergeGeometries([
    plain(at(shin, 0, -0.17, 0), TROUSERS[side]),
    plain(at(new RoundedBoxGeometry(0.24, 0.15, 0.38, 1, 0.05), 0, -0.35, 0.06), 0x2a2420),
  ]);
}

/** What the picture remembers about a fighter between frames. */
interface Pose {
  x: number; z: number; px: number; pz: number;
  yaw: number; pitch: number; sway: number; crouch: number;
  armL: number; armR: number; spread: number; head: number;
  step: number; spin: number; axis: number; tired: number;
  /** Knocked back by a blow, 1 and falling. */
  jolt: number;
  grip: Grip;
}

interface FlyingHat { side: Side; x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; vr: number; still: boolean }
interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; star: boolean }

const lerpAngle = (a: number, b: number, k: number) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
};

export class Crowd {
  private readonly match: Match;
  private readonly poses: Pose[];
  private readonly parts: { body: THREE.InstancedMesh; head: THREE.InstancedMesh; hat: THREE.InstancedMesh; arm: THREE.InstancedMesh; leg: THREE.InstancedMesh }[] = [];
  private readonly index: number[] = [];
  private readonly weapons: { mesh: THREE.InstancedMesh; side: Side; arm: Arm }[] = [];
  /** Which weapon mesh a fighter's is in, and where. */
  private readonly carries: { mesh: THREE.InstancedMesh; at: number }[] = [];
  private readonly stones: THREE.InstancedMesh;
  private readonly ponies: Ponies;
  private readonly throwers: Throwers;
  private readonly stars: THREE.InstancedMesh;
  private readonly hats: FlyingHat[] = [];
  private readonly puffs: Puff[] = [];
  private readonly puffMesh: THREE.InstancedMesh;
  private readonly gloom: THREE.InstancedMesh;
  private readonly sweat: THREE.InstancedMesh;
  private nextPuff = 0;

  private readonly root = new THREE.Matrix4();
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly q2 = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly c = new THREE.Color();
  private readonly red = new THREE.Color(0xe0301e);

  constructor(scene: THREE.Scene, match: Match) {
    this.match = match;
    const n = match.fighters.length;
    const mat = () => new THREE.MeshLambertMaterial({ vertexColors: true });
    const make = (g: THREE.BufferGeometry, count: number, shadow = true) => {
      const mesh = new THREE.InstancedMesh(g, mat(), count);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = shadow;
      mesh.receiveShadow = shadow;
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    };
    for (const side of [0, 1] as const) {
      const mine = match.fighters.filter((f) => f.side === side);
      mine.forEach((f, i) => { this.index[f.id] = i; });
      const set = {
        body: make(bodyShape(side), n / 2), head: make(headShape(side), n / 2), hat: make(hatShape(side), n / 2),
        arm: make(armShape(side), n), leg: make(legShape(side), n),
      };
      mine.forEach((f, i) => {
        set.head.setColorAt(i, this.c.set(SKIN[(f.id * 7 + f.squad) % SKIN.length]!));
        // Squads differ a shade, enough to keep them apart in a heap.
        const shade = (f.squad % 2) * 0.35;
        this.c.set(COAT[side]).lerp(new THREE.Color(COAT_LIGHT[side]), shade);
        set.body.setColorAt(i, this.c);
        set.arm.setColorAt(i * 2, this.c);
        set.arm.setColorAt(i * 2 + 1, this.c);
      });
      this.parts.push(set);
      // The rock in the valley hides whoever walks behind it. Drawn after the
      // ground and before the people, so that nobody shines through a friend.
      if (match.supply) {
        for (const part of [set.body, set.head]) {
          const through = new THREE.InstancedMesh(part.geometry, new THREE.MeshBasicMaterial({
            color: COAT_LIGHT[side], depthFunc: THREE.GreaterDepth, depthWrite: false,
          }), n / 2);
          through.instanceMatrix = part.instanceMatrix;
          through.renderOrder = BEHIND + 1;
          through.frustumCulled = false;
          scene.add(through);
        }
      }
      for (const arm of ['shield', 'pole', 'mallet', 'sling'] as const) {
        const hands = mine.filter((f) => f.arm === arm);
        if (hands.length === 0) continue;
        const mesh = make(weaponShape(arm, side), hands.length);
        hands.forEach((f, i) => { this.carries[f.id] = { mesh, at: i }; });
        this.weapons.push({ mesh, side, arm });
      }
    }
    this.ponies = new Ponies(match, make);
    this.throwers = new Throwers(scene, match);
    this.poses = match.fighters.map((f) => ({
      x: f.x, z: f.z, px: f.x, pz: f.z, yaw: Math.atan2(f.fx, -f.fz),
      pitch: 0, sway: 0, crouch: 0, armL: 0, armR: 0, spread: 0.15, head: 0,
      step: f.id * 1.7, spin: 0, axis: 0, tired: 0, jolt: 0, grip: newGrip(),
    }));
    const flat = (color: number) => new THREE.MeshLambertMaterial({ color });
    this.puffMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), flat(0xe6dcc8), 180);
    this.gloom = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.15, 1), flat(0x3d3d46), n * 3);
    this.sweat = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 6, 5), flat(0x9fd8f5), n * 2);
    this.stones = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.17, 0), flat(0x6d6a66), 64);
    this.stones.castShadow = true;
    this.stars = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffd84a }), 180);
    for (const mesh of [this.puffMesh, this.gloom, this.sweat, this.stones, this.stars]) {
      mesh.frustumCulled = false;
      scene.add(mesh);
    }
  }

  /** Call before each step of the match, so frames can fall between steps. */
  remember(): void {
    this.match.fighters.forEach((f, i) => { const p = this.poses[i]!; p.px = f.x; p.pz = f.z; });
  }

  /** Reacts to what happened in one step. */
  react(): void {
    for (const e of this.match.events) {
      if (e.kind === 'blow') {
        const y = this.match.terrain.height(e.x, e.z);
        this.poses[e.id]!.jolt = e.blocked ? 0.25 : 1;
        // Stars for a blow that got through, a bit of dust for one that did not.
        if (e.blocked) this.puff(e.x, y + 1.1, e.z, 0.12, 1);
        else for (let i = 0; i < (e.arm === 'mallet' ? 6 : 3); i++) this.puff(e.x, y + 1.5, e.z, e.arm === 'mallet' ? 0.2 : 0.15, 3.2, true);
      }
      if (e.kind === 'crash') {
        const y = this.match.terrain.height(e.x, e.z);
        for (let i = 0; i < 16; i++) this.puff(e.x, y + 0.3, e.z, 0.4, 4.5);
      }
      if (e.kind !== 'topple' && e.kind !== 'faceplant') continue;
      const f = this.match.fighters[e.id]!;
      const y = this.match.terrain.height(f.x, f.z);
      for (let i = 0; i < 5; i++) this.puff(f.x, y + 0.2, f.z, 0.28, 1.6);
      if (e.hat) {
        const a = Math.random() * 6.3;
        this.hats.push({
          side: f.side, x: f.x, y: y + 1.6, z: f.z,
          vx: f.vx * 0.5 + Math.cos(a) * 1.2, vy: 5.5 + Math.random() * 2, vz: f.vz * 0.5 + Math.sin(a) * 1.2,
          r: 0, vr: 6 + Math.random() * 8, still: false,
        });
      }
    }
  }

  private puff(x: number, y: number, z: number, size: number, speed: number, star = false): void {
    const a = Math.random() * 6.3;
    this.puffs[this.nextPuff] = {
      x, y, z, vx: Math.cos(a) * speed * Math.random(), vy: 0.6 + Math.random() * speed * 0.5, vz: Math.sin(a) * speed * Math.random(),
      age: 0, life: 0.5 + Math.random() * 0.5, size: size * (0.6 + Math.random() * 0.8), star,
    };
    this.nextPuff = (this.nextPuff + 1) % 180;
  }

  /** Where a fighter is drawn right now. */
  shown(id: number): { x: number; z: number } { return this.poses[id]!; }

  update(dt: number, time: number, between: number): void {
    const { match } = this;
    let gloom = 0;
    let drops = 0;
    for (const f of match.fighters) {
      const p = this.poses[f.id]!;
      p.x = p.px + (f.x - p.px) * between;
      p.z = p.pz + (f.z - p.pz) * between;
      const ground = match.terrain.height(p.x, p.z);
      const size = GIRTH * Math.cbrt(f.mass / BUILD[f.arm].mass);
      const riding = f.arm === 'pony' && (f.state === 'up' || f.state === 'back');
      this.pose(f, p, dt, time);

      if (f.state === 'roll') this.tumble(f, p, ground, size, dt);
      else {
        const low = f.state === 'sulk' ? 0.16 : f.state === 'flat' ? 0.2 : riding ? SADDLE / size : HIP - p.crouch * 0.2;
        const bob = f.state === 'up' || f.state === 'back'
          ? Math.abs(Math.sin(p.step)) * 0.05 + Math.sin(time * (3 + p.tired * 5) + f.id) * 0.02 * (1 + p.tired * 2) : 0;
        // Lean about the feet, not the hips: that is what a shove looks like.
        this.q.setFromEuler(this.e.set(p.pitch, 0, p.sway));
        this.v.set(0, low + bob, 0).applyQuaternion(this.q);
        // Feet back, shoulders where the push is. Otherwise two leaning ranks
        // end up inside each other.
        if (f.state === 'up') this.v.z -= Math.sin(p.pitch) * (riding ? SADDLE : 0.95);
        this.q2.setFromAxisAngle(UP, p.yaw);
        this.v.applyQuaternion(this.q2);
        this.q2.multiply(this.q);
        this.v.multiplyScalar(size);
        this.v.x += p.x; this.v.y += ground; this.v.z += -p.z;
        this.root.compose(this.v, this.q2, this.s.setScalar(size));
      }
      this.place(f, p);

      if (f.state === 'sulk') {
        // A small private storm.
        for (let i = 0; i < 3; i++) {
          const a = time * 3 + (i * Math.PI * 2) / 3 + f.id;
          this.v.set(p.x + Math.cos(a) * 0.24, ground + 1.75 + Math.sin(a * 2) * 0.06, -p.z + Math.sin(a) * 0.24);
          this.gloom.setMatrixAt(gloom++, this.m.makeTranslation(this.v));
        }
      }
      if (f.state === 'up' && p.tired > 0.55) {
        for (let i = 0; i < 2; i++) {
          const t = (time * 1.1 + f.id * 0.37 + i * 0.5) % 1;
          const a = p.yaw + (i ? 1.3 : -1.3);
          this.v.set(p.x + Math.sin(a) * (0.35 + t * 0.35), ground + 1.55 + t * 0.5 - t * t * 1.0, -p.z + Math.cos(a) * (0.35 + t * 0.35));
          this.sweat.setMatrixAt(drops++, this.m.makeTranslation(this.v));
        }
      }
    }
    this.gloom.count = gloom;
    this.sweat.count = drops;
    this.gloom.instanceMatrix.needsUpdate = true;
    this.sweat.instanceMatrix.needsUpdate = true;
    this.updateHats(dt);
    this.updatePuffs(dt);
    this.updateStones();
    this.ponies.update(dt, time, (id) => this.poses[id]!);
    this.throwers.update(dt);
    for (const w of this.weapons) w.mesh.instanceMatrix.needsUpdate = true;
    for (const set of this.parts) {
      for (const mesh of Object.values(set)) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private pose(f: Fighter, p: Pose, dt: number, time: number): void {
    const k = 1 - Math.exp(-dt * 10);
    const speed = Math.hypot(f.vx, f.vz);
    p.tired += (THREE.MathUtils.clamp((0.6 - f.stamina) / 0.5, 0, 1) - p.tired) * Math.min(1, dt * 2);
    let pitch = 0, sway = 0, crouch = 0, armL = 0.1, armR = 0.1, spread = 0.18, head = p.tired * 0.35;
    if (f.state === 'up') {
      const squad = this.match.squads[f.side][f.squad]!;
      const heave = this.match.heave(f.side, f.squad) - 0.72;
      const touch = f.pressure > 0.3 ? 1 : 0;
      const shove = squad.order === 'push' && squad.contact ? 1 : 0;
      // Boots scrabble when the legs work and the body goes nowhere.
      p.step += (speed * 3.4 + shove * (3 + heave * 9)) * dt;
      pitch = Math.min(0.22, speed * 0.07) + touch * 0.18;
      const swing = Math.sin(p.step) * Math.min(0.7, speed * 0.35);
      armL = swing; armR = -swing;
      if (shove) {
        pitch = 0.3 + heave * 0.42;
        armL = armR = -1.45 + heave * 0.1;
        spread = 0.1;
        crouch = 0.35;
        if (heave > 0.6 && Math.random() < dt * 3) this.puff(p.x, this.match.terrain.height(p.x, p.z) + 0.05, p.z, 0.14, 0.8);
      } else if (squad.order === 'brace') {
        pitch = 0.5; crouch = 0.75; armL = armR = -1.25; spread = 0.3; head = -0.3;
      } else if (touch) { armL = armR = -1.3; pitch = 0.12; }
      const body = swingArms(p.grip, f, this.match, dt);
      if (f.arm === 'pole' || f.arm === 'mallet') {
        // Both hands on it. The body goes along with the blow.
        armL = armR = p.grip.angle;
        spread = -0.28;
        pitch = Math.min(pitch, 0.3) + body;
      } else if (f.arm === 'sling') { armR = p.grip.angle; pitch += body; }
      else if (f.arm === 'pony') { armL = armR = -1.15; spread = -0.2; crouch = 0; pitch = Math.min(pitch, 0.35); }
      else if (squad.machine) {
        // One long pull, then a slow haul to get the beam down again.
        const { load } = squad.machine;
        if (squad.order === 'go') { armL = armR = -0.9; pitch = 0.3; }
        else if (load < 0.5) { armL = armR = -0.5; crouch = 0.9; pitch = 0.45; }
        else { armL = armR = -2.5 + Math.sin(time * 4 + f.id) * 0.15; spread = -0.1; }
      } else if (f.arm === 'shield') { armL = -1.35; spread = 0; if (!shove && !touch) pitch = Math.min(pitch, 0.1); }
      if (this.match.holiday > 0) {
        // Everybody waves at the people they were shoving.
        pitch = -0.05; crouch = 0; spread = 0.25; head = 0;
        armL = -0.2; armR = -2.75 + Math.sin(time * 8 + f.id) * 0.4;
      }
      pitch -= p.jolt * 0.45;
      if (f.balance < 0.45) {
        // Going, going. Arms round and round, weight on the heels.
        const w = (0.45 - f.balance) / 0.45;
        pitch = pitch * (1 - w) - 0.55 * w;
        sway = Math.sin(time * 9 + f.id) * 0.3 * w;
        armL = -time * 15; armR = -time * 15 + Math.PI;
        spread = 0.5 + w * 0.6;
        crouch = 0;
        head = -0.3 * w;
      }
      head += p.tired * 0.15 * Math.sin(time * 6 + f.id);
    } else if (f.state === 'back') {
      p.step += speed * 3.4 * dt;
      pitch = 0.22; head = 0.55; armL = Math.sin(p.step) * 0.12; armR = -armL; spread = 0.05;
    } else if (f.state === 'sulk') {
      const shake = f.since < 1.6 ? Math.sin(time * 9) * 0.35 : 0;
      pitch = -0.05; head = 0.4; sway = 0; armL = armR = -1.0; spread = -0.75; p.axis = shake;
    } else if (f.state === 'flat') {
      const down = Math.min(1, f.since * 5);
      const rise = Math.max(0, f.since - f.until + 0.4) / 0.4;
      pitch = 1.5 * down * (1 - rise * 0.8); armL = armR = -2.7; spread = 0.5; head = -0.4;
    }
    const wind = f.state === 'up' && (f.balance < 0.45 || p.grip.follow > 0 || f.swing >= 0);
    p.jolt *= Math.exp(-dt * 7);
    p.pitch += (pitch - p.pitch) * (f.state === 'flat' ? 1 : k);
    p.sway += (sway - p.sway) * k;
    p.crouch += (crouch - p.crouch) * k;
    p.armL = wind ? armL : lerpAngle(p.armL, armL, k);
    p.armR = wind ? armR : lerpAngle(p.armR, armR, k);
    p.spread += (spread - p.spread) * k;
    p.head += (head - p.head) * k;
    if (f.state !== 'sulk') p.axis *= 1 - k;
    // Sulkers turn their backs on the whole affair.
    const yaw = f.state === 'sulk' ? (f.side === 0 ? -1 : 1) * 1.1 : Math.atan2(f.fx, -f.fz);
    if (f.state !== 'roll') p.yaw = lerpAngle(p.yaw, yaw, 1 - Math.exp(-dt * 8));
  }

  /** Head over heels, turning exactly as fast as the ground goes by. */
  private tumble(f: Fighter, p: Pose, ground: number, size: number, dt: number): void {
    const speed = Math.hypot(f.vx, f.vz);
    p.spin += Math.max(1.5, speed) / 0.55 * dt;
    const bounce = Math.abs(Math.sin(p.spin * 0.5)) * Math.min(0.55, speed * 0.1);
    this.v.set(f.vx, 0, -f.vz);
    if (speed > 0.05) this.v.divideScalar(speed); else this.v.set(0, 0, 1);
    const axis = this.v.clone().set(this.v.z, 0, -this.v.x);
    const yaw = Math.atan2(f.vx, -f.vz);
    p.yaw = yaw;
    this.q.setFromAxisAngle(axis, p.spin);
    this.q2.setFromAxisAngle(UP, yaw);
    this.q.multiply(this.q2);
    // The middle of the body is a little above the hips.
    this.v.set(0, -0.3 * size, 0).applyQuaternion(this.q);
    this.v.x += p.x; this.v.y += ground + 0.5 * size + bounce; this.v.z += -p.z;
    this.root.compose(this.v, this.q, this.s.setScalar(size));
    p.armL = -2.4 + Math.sin(p.spin * 2) * 0.6;
    p.armR = -2.4 - Math.sin(p.spin * 2) * 0.6;
    p.spread = 0.8;
    p.step = p.spin;
    p.head = 0.3; p.pitch = 0; p.sway = 0;
    if (Math.random() < speed * dt * 2.2) this.puff(p.x, ground + 0.1, p.z, 0.2, 1);
  }

  /** Puts the parts on the body. */
  private place(f: Fighter, p: Pose): void {
    const set = this.parts[f.side]!;
    const i = this.index[f.id]!;
    const part = (mesh: THREE.InstancedMesh, n: number, x: number, y: number, z: number, rx: number, ry: number, rz: number) => {
      this.q.setFromEuler(this.e.set(rx, ry, rz));
      this.m.compose(this.v.set(x, y, z), this.q, this.s.setScalar(1)).premultiply(this.root);
      mesh.setMatrixAt(n, this.m);
    };
    const square = f.side === 1;
    part(set.body, i, 0, 0, 0, 0, 0, 0);
    const neck = square ? 0.76 : 0.72;
    part(set.head, i, 0, neck, 0.02, p.head, p.axis, 0);
    if (f.hat) {
      // The hat rides on the head and leans with it.
      part(set.hat, i, 0, neck + Math.cos(p.head) * 0.47, 0.02 + Math.sin(p.head) * 0.47, p.head, p.axis, 0);
    } else set.hat.setMatrixAt(i, ZERO);
    const shoulder = square ? 0.5 : 0.46;
    part(set.arm, i * 2, shoulder, 0.6, 0.02, p.armL, 0, p.spread);
    part(set.arm, i * 2 + 1, -shoulder, 0.6, 0.02, p.armR, 0, -p.spread);
    const held = this.carries[f.id];
    if (held) {
      const g = p.grip;
      if (f.state === 'sulk') part(held.mesh, held.at, f.arm === 'shield' ? 0 : 0.7, f.arm === 'shield' ? 0.35 : 0, f.arm === 'shield' ? -0.5 : 0.9, f.arm === 'shield' ? -0.2 : 1.5, 0, 0);
      else if (f.arm === 'shield') part(held.mesh, held.at, 0, 0.42, 0.62, 0, 0, 0);
      else if (f.arm === 'sling') part(held.mesh, held.at, -shoulder, 0.6, 0.02, p.armR, 0, -p.spread);
      else {
        const angle = f.state === 'up' ? g.angle : f.state === 'back' ? -2.7 : p.armR;
        const far = g.thrust;
        part(held.mesh, held.at, f.state === 'back' ? 0.35 : 0, 0.6 - Math.cos(angle) * far, 0.05 - Math.sin(angle) * far, angle, 0, 0);
      }
    }
    let a: number, b: number, wide = 0.05;
    if (f.state === 'sulk') { a = b = -1.45; wide = 0.25; }
    else if (f.arm === 'pony' && (f.state === 'up' || f.state === 'back')) { a = b = -0.55 - p.pitch; wide = 0.75; }
    else if (f.state === 'flat') { a = b = 0.1; }
    else if (f.state === 'roll') { a = -1.2 + Math.sin(p.step * 2) * 0.5; b = -1.2 - Math.sin(p.step * 2) * 0.5; wide = 0.3; }
    else {
      const braced = this.match.squads[f.side][f.squad]!.order === 'brace' && f.state === 'up';
      const swing = Math.sin(p.step) * (f.state === 'back' ? 0.35 : 0.55) * Math.min(1, 0.15 + Math.hypot(f.vx, f.vz) * 0.6 + f.effort);
      // Legs stay under the feet while the body leans.
      a = (braced ? 0.55 : swing) - p.pitch * 0.35;
      b = (braced ? -0.6 : -swing) - p.pitch * 0.35;
    }
    part(set.leg, i * 2, 0.2, 0, 0, a, 0, wide);
    part(set.leg, i * 2 + 1, -0.2, 0, 0, b, 0, -wide);
    // Tired faces go red. It is the one thing to read on a whole squad.
    this.c.set(SKIN[(f.id * 7 + f.squad) % SKIN.length]!).lerp(this.red, p.tired * 0.75);
    set.head.setColorAt(i, this.c);
  }

  private hatMeshes: THREE.InstancedMesh[] | null = null;
  private updateHats(dt: number): void {
    if (!this.hatMeshes) {
      this.hatMeshes = this.parts.map((set) => {
        const m = new THREE.InstancedMesh(set.hat.geometry, set.hat.material, set.hat.count);
        m.castShadow = true;
        m.frustumCulled = false;
        m.count = 0;
        set.hat.parent!.add(m);
        return m;
      });
    }
    const n = [0, 0];
    for (const h of this.hats) {
      if (!h.still) {
        h.vy -= 13 * dt;
        h.x += h.vx * dt; h.y += h.vy * dt; h.z += h.vz * dt; h.r += h.vr * dt;
        const g = this.match.terrain.height(h.x, h.z) + 0.12;
        if (h.y < g) {
          h.y = g; h.vy = -h.vy * 0.4; h.vx *= 0.6; h.vz *= 0.6; h.vr *= 0.5;
          // Right way up. Upside down, a round hat looks like a selection ring.
          if (h.vy < 0.8) { h.still = true; h.r = Math.round(h.r / (Math.PI * 2)) * Math.PI * 2 + 0.2; }
        }
      }
      this.q.setFromEuler(this.e.set(h.r, h.x * 3, 0.1));
      this.m.compose(this.v.set(h.x, h.y, -h.z), this.q, this.s.setScalar(GIRTH));
      this.hatMeshes[h.side]!.setMatrixAt(n[h.side]!++, this.m);
    }
    this.hatMeshes.forEach((m, i) => { m.count = n[i]!; m.instanceMatrix.needsUpdate = true; });
  }

  /** Stones fly high enough to be followed by eye. */
  private updateStones(): void {
    let n = 0;
    for (const s of this.match.stones) {
      if (s.sack) continue;
      const t = Math.min(1, (this.match.time - s.from) / (s.at - s.from));
      const x = s.x0 + (s.x - s.x0) * t;
      const z = s.z0 + (s.z - s.z0) * t;
      const y0 = this.match.terrain.height(s.x0, s.z0) + 1.7;
      const y1 = this.match.terrain.height(s.x, s.z) + 1.3;
      const far = Math.hypot(s.x - s.x0, s.z - s.z0);
      this.m.makeRotationX(t * 14).setPosition(x, y0 + (y1 - y0) * t + 4 * t * (1 - t) * far * 0.28, -z);
      if (n < 64) this.stones.setMatrixAt(n++, this.m);
    }
    this.stones.count = n;
    this.stones.instanceMatrix.needsUpdate = true;
  }

  private updatePuffs(dt: number): void {
    let n = 0;
    let stars = 0;
    for (const p of this.puffs) {
      if (!p || p.age > p.life) continue;
      p.age += dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vx *= 1 - dt * 3; p.vz *= 1 - dt * 3; p.vy *= 1 - dt * 2;
      const t = p.age / p.life;
      const size = p.size * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI);
      this.m.makeScale(size, size, size).setPosition(p.x, p.y, -p.z);
      if (p.star) this.stars.setMatrixAt(stars++, this.m);
      else this.puffMesh.setMatrixAt(n++, this.m);
    }
    this.stars.count = stars;
    this.stars.instanceMatrix.needsUpdate = true;
    this.puffMesh.count = n;
    this.puffMesh.instanceMatrix.needsUpdate = true;
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
