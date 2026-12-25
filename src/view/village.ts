import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Match, Side } from '../sim/match.ts';
import type { Supply } from '../sim/supply.ts';
import { TEA_MOST } from '../sim/tuning.ts';
import { along, CAMP, ROADS } from '../sim/valley.ts';
import { paint } from './ground.ts';
import { BEHIND, COAT, COAT_LIGHT, HAT, SKIN } from './look.ts';

const WOOD = 0x8a6a43;
const TEA = 0xb8341b;

/** Meters a hut stands beside its site, so that nobody fights inside it. */
const ASIDE = 3;

/** Huts, camps and the people who carry the tea. Round and square again, so
 *  that a hut can be told apart without its color. */
export class Village {
  private readonly match: Match;
  private readonly supply: Supply;
  private readonly huts: { stakes: THREE.Mesh; frame: THREE.Mesh; built: [THREE.Mesh, THREE.Mesh]; tea: THREE.Mesh[] }[] = [];
  private readonly porters: { group: THREE.Group; load: THREE.Mesh; step: number; x: number; z: number }[] = [];
  private readonly material = new THREE.MeshLambertMaterial({ vertexColors: true });

  constructor(scene: THREE.Scene, match: Match, supply: Supply) {
    this.match = match;
    this.supply = supply;
    const house = [this.house(0), this.house(1)] as const;
    const stakes = mergeGeometries([0, 1, 2, 3].map((i) =>
      box(0.12, 0.7, 0.12, i < 2 ? -1.3 : 1.3, 0.35, i % 2 ? -1.1 : 1.1, WOOD)).concat(box(2.6, 0.04, 0.05, 0, 0.55, 1.1, 0xf6f3e8), box(2.6, 0.04, 0.05, 0, 0.55, -1.1, 0xf6f3e8)));
    const frame = mergeGeometries([
      ...[-1.2, 1.2].flatMap((x) => [-1, 1].map((z) => box(0.16, 2, 0.16, x, 1, z, WOOD))),
      box(2.7, 0.14, 0.14, 0, 1.95, 1, WOOD), box(2.7, 0.14, 0.14, 0, 1.95, -1, WOOD), box(0.14, 0.14, 2.2, 1.2, 1.95, 0, WOOD), box(0.14, 0.14, 2.2, -1.2, 1.95, 0, WOOD),
    ]);
    const crate = mergeGeometries([box(0.55, 0.45, 0.55, 0, 0.23, 0, WOOD), box(0.57, 0.12, 0.57, 0, 0.3, 0, TEA)]);
    for (const h of supply.huts) {
      const { x } = h.site;
      const z = h.site.z + ASIDE;
      const add = (g: THREE.BufferGeometry, dx = 0, dz = 0) => {
        const m = this.mesh(g);
        m.position.set(x + dx, match.terrain.height(x + dx, z + dz), -(z + dz));
        scene.add(m);
        return m;
      };
      this.huts.push({
        stakes: add(stakes), frame: add(frame), built: [add(house[0]), add(house[1])],
        tea: Array.from({ length: TEA_MOST }, (_, i) => add(crate, (i - (TEA_MOST - 1) / 2) * 0.72, -1.9)),
      });
    }
    this.camps(scene, house);
    for (const p of supply.porters) {
      const group = new THREE.Group();
      const body = p.side === 0
        ? mergeGeometries([ball(0.36, 0, 0.85, 0, COAT[0]), ball(0.23, 0, 1.4, 0, SKIN[1]), ball(0.2, 0, 1.6, 0, HAT[0])])
        : mergeGeometries([box(0.62, 0.7, 0.5, 0, 0.85, 0, COAT[1]), box(0.4, 0.4, 0.38, 0, 1.4, 0, SKIN[1]), box(0.44, 0.16, 0.42, 0, 1.64, 0, HAT[1])]);
      const legs = mergeGeometries([box(0.18, 0.5, 0.2, -0.15, 0.25, 0, 0x33363a), box(0.18, 0.5, 0.2, 0.15, 0.25, 0, 0x33363a)]);
      // More basket than person.
      const load = this.mesh(mergeGeometries([box(0.85, 1.05, 0.55, 0, 1.35, -0.52, 0xc79a5b), box(0.89, 0.16, 0.59, 0, 1.45, -0.52, TEA)]));
      group.add(this.mesh(body), this.mesh(legs), load);
      group.scale.setScalar(1.1);
      scene.add(group);
      this.porters.push({ group, load, step: 0, x: p.x, z: p.z });
    }
  }

  private mesh(g: THREE.BufferGeometry): THREE.Mesh {
    const m = new THREE.Mesh(g, this.material);
    m.castShadow = true;
    m.receiveShadow = true;
    m.renderOrder = BEHIND;
    return m;
  }

  private house(side: Side): THREE.BufferGeometry {
    const wall = 0xd9c7a0;
    const flag = [box(0.07, 2.2, 0.07, 1.5, 2.6, 0, WOOD), box(0.75, 0.45, 0.04, 1.9, 3.45, 0, COAT_LIGHT[side])];
    return mergeGeometries(side === 0 ? [
      paint(new THREE.CylinderGeometry(1.35, 1.45, 1.5, 14).toNonIndexed().translate(0, 0.75, 0), wall),
      paint(new THREE.SphereGeometry(1.65, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed().scale(1, 0.75, 1).translate(0, 1.45, 0), COAT[0]),
      box(0.7, 1.1, 0.1, 0, 0.55, 1.42, 0x3a2f24), ...flag,
    ] : [
      box(2.7, 1.6, 2.3, 0, 0.8, 0, wall), box(3.1, 0.3, 2.7, 0, 1.75, 0, COAT[1]), box(2.2, 0.35, 1.8, 0, 2.05, 0, COAT[1]),
      box(0.7, 1.1, 0.1, 0, 0.55, 1.16, 0x3a2f24), ...flag,
    ]);
  }

  /** Where everybody starts and where tea is free. */
  private camps(scene: THREE.Scene, house: readonly [THREE.BufferGeometry, THREE.BufferGeometry]): void {
    for (const side of [0, 1] as const) {
      const home = side === 0 ? -1 : 1;
      for (const [dx, dz, size] of [[1, -9, 1.3], [2.5, 13, 1.1], [3, 18, 0.9], [2, -14, 0.9]] as const) {
        const m = this.mesh(house[side]);
        const x = home * (CAMP.x + dx);
        const z = CAMP.z + dz;
        m.position.set(x, this.match.terrain.height(x, z), -z);
        m.scale.setScalar(size);
        scene.add(m);
      }
    }
  }

  update(dt: number, time: number): void {
    this.supply.huts.forEach((h, i) => {
      const v = this.huts[i]!;
      v.stakes.visible = h.owner === null;
      v.frame.visible = h.owner === null && h.work > 0.02;
      v.frame.scale.y = Math.max(0.05, h.work);
      v.built.forEach((m, side) => {
        m.visible = h.owner === side;
        // A hut that is being taken down complains about it.
        const shaky = h.work < 1 ? 1 - h.work * 0.5 : 0;
        m.rotation.z = Math.sin(time * 23) * 0.05 * shaky;
        m.scale.y = 0.55 + 0.45 * h.work;
      });
      v.tea.forEach((m, n) => { m.visible = h.owner !== null && h.tea > n + 0.05; });
    });
    this.supply.porters.forEach((p, i) => {
      const v = this.porters[i]!;
      const dx = p.x - v.x;
      const dz = p.z - v.z;
      const moved = Math.hypot(dx, dz);
      v.group.visible = p.state !== 'camp';
      v.load.visible = p.state === 'out';
      if (dt > 0 && moved > 1e-4) {
        v.step += moved * 3.2;
        // The road ahead, so they do not twitch at every bend.
        const ahead = along(ROADS[this.supply.huts[p.hut]!.site.pass]!, p.gone + (p.state === 'out' ? 1.5 : -1.5), p.side);
        v.group.rotation.y = Math.atan2(ahead.x - p.x, -(ahead.z - p.z));
      }
      v.x = p.x;
      v.z = p.z;
      v.group.position.set(p.x, this.match.terrain.height(p.x, p.z) + Math.abs(Math.sin(v.step)) * 0.1, -p.z);
      v.group.rotation.z = Math.sin(v.step) * (p.state === 'fled' ? 0.22 : 0.08);
    });
  }
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) =>
  paint(new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z), c);
const ball = (r: number, x: number, y: number, z: number, c: number) =>
  paint(new THREE.SphereGeometry(r, 12, 9).toNonIndexed().translate(x, y, z), c);
