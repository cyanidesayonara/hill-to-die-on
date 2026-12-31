import * as THREE from 'three';
import type { Match } from '../sim/match.ts';
import { COAT_LIGHT } from './look.ts';

/** Pieces in each of the eight arms that make a frame. */
const PIECES = 6;
/** Share of a side that an arm covers. */
const ARM = 0.42;
const THICK = 0.24;
/** Sweets in the air during a holiday, and seconds each one flies. */
const SWEETS = 36;
const FLIGHT = 1.3;

/** Four corners laid over the ground, like the marks in a viewfinder. */
class Frame {
  readonly mesh: THREE.Mesh;
  private readonly at: THREE.BufferAttribute;

  constructor(color: number, opacity: number) {
    const g = new THREE.BufferGeometry();
    this.at = new THREE.BufferAttribute(new Float32Array(8 * (PIECES + 1) * 6), 3);
    this.at.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.at);
    const index: number[] = [];
    for (let a = 0; a < 8; a++) {
      for (let i = 0; i < PIECES; i++) {
        const k = (a * (PIECES + 1) + i) * 2;
        index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  lay(match: Match, cx: number, cz: number, half: number, thick: number): void {
    const { terrain } = match;
    const p = this.at.array as Float32Array;
    let n = 0;
    const put = (x: number, z: number) => {
      const u = Math.min(terrain.half, Math.max(-terrain.half, x));
      const v = Math.min(terrain.depth, Math.max(0, z));
      p[n++] = u; p[n++] = terrain.height(u, v) + 0.1; p[n++] = -v;
    };
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        for (let i = 0; i <= PIECES; i++) {
          const x = cx + sx * half * (1 - (i / PIECES) * ARM);
          put(x, cz + sz * half); put(x, cz + sz * (half - thick));
        }
        for (let i = 0; i <= PIECES; i++) {
          const z = cz + sz * half * (1 - (i / PIECES) * ARM);
          put(cx + sx * half, z); put(cx + sx * (half - thick), z);
        }
      }
    }
    this.at.needsUpdate = true;
  }
}

/** What television leaves on the hill: a frame round whatever it is filming,
 *  a fainter one where it goes next, a spot for lessons, and sweets. */
export class OnAir {
  private readonly match: Match;
  private readonly now = new Frame(0xffffff, 0.95);
  private readonly next = new Frame(0x26231f, 0.45);
  private readonly spot = new Frame(0xf0c33c, 1);
  private readonly sweets: THREE.InstancedMesh;
  private readonly d = new THREE.Object3D();
  private readonly shown = { x: 0, z: 0 };
  /** A place the porter points at. */
  point: { x: number; z: number } | null = null;

  constructor(scene: THREE.Scene, match: Match) {
    this.match = match;
    scene.add(this.now.mesh, this.next.mesh, this.spot.mesh);
    if (match.show) Object.assign(this.shown, match.show.at);
    this.sweets = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial(), SWEETS);
    this.sweets.frustumCulled = false;
    this.sweets.count = 0;
    const colors = [0xe24b2c, 0xf0c33c, 0xfbfbf6, COAT_LIGHT[0], COAT_LIGHT[1]];
    for (let i = 0; i < SWEETS; i++) this.sweets.setColorAt(i, new THREE.Color(colors[i % colors.length]!));
    scene.add(this.sweets);
  }

  update(dt: number, time: number): void {
    const { match, shown } = this;
    const { show } = match;
    this.now.mesh.visible = this.next.mesh.visible = show !== null;
    if (show) {
      // It swings over instead of jumping, so that an eye can follow.
      const k = 1 - Math.exp(-dt * 5);
      shown.x += (show.at.x - shown.x) * k;
      shown.z += (show.at.z - shown.z) * k;
      this.now.lay(match, shown.x, shown.z, show.wide, THICK * (match.supply ? 2 : 1));
      this.next.lay(match, show.next.x, show.next.z, show.wide * 0.96, THICK * (match.supply ? 2 : 1));
    }
    this.spot.mesh.visible = this.point !== null;
    if (this.point) this.spot.lay(match, this.point.x, this.point.z, 1.9 + Math.sin(time * 5) * 0.2, 0.22);
    this.throwSweets(time);
  }

  /** Both sides swap sweets on a holiday. */
  private throwSweets(time: number): void {
    const { match, d } = this;
    this.sweets.count = 0;
    if (match.holiday <= 0) return;
    const [a, b] = match.squads.map((side) => side.filter((s) => s.up > 0));
    if (!a!.length || !b!.length) return;
    for (let i = 0; i < SWEETS; i++) {
      const from = (i % 2 ? a! : b!)[i % (i % 2 ? a! : b!).length]!;
      const others = i % 2 ? b! : a!;
      const to = others.reduce((p, q) => (Math.hypot(q.mx - from.mx, q.mz - from.mz) < Math.hypot(p.mx - from.mx, p.mz - from.mz) ? q : p));
      const t = (time / FLIGHT + i * 0.37) % 1;
      const x = from.mx + (to.mx - from.mx) * t + Math.sin(i * 5) * 1.3;
      const z = from.mz + (to.mz - from.mz) * t + Math.cos(i * 7) * 1.3;
      d.position.set(x, match.terrain.height(x, z) + 1.2 + Math.sin(t * Math.PI) * 2.6, -z);
      d.updateMatrix();
      this.sweets.setMatrixAt(this.sweets.count++, d.matrix);
    }
    this.sweets.instanceMatrix.needsUpdate = true;
  }
}
