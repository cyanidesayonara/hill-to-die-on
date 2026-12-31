import * as THREE from 'three';
import type { Terrain } from '../sim/terrain.ts';
import { FIELD_X } from '../sim/tuning.ts';
import { CAMP } from '../sim/valley.ts';
import { LEVELS } from './quality.ts';

/** What the camera looks at. Below the middle of the field, because the orders
 *  cover the bottom of the window. */
const MIDDLE = 10.5;
/** Meters the shadows are moved at a time. Moving them with every frame made
 *  their edges crawl. */
const SHADOW_STEP = 4;
const SUN = new THREE.Vector3(-30, 30, 10);

/** The hour and the weather. */
export type Light = 'day' | 'dusk' | 'cold';
const LIGHT: Record<Light, { sun: number; strong: number; above: number; sky: number }> = {
  day: { sun: 0xfff1d8, strong: 2.8, above: 0xeaf4ff, sky: 0xcfe0ea },
  dusk: { sun: 0xffd3a6, strong: 2.8, above: 0xe6e0f2, sky: 0xf0d0ba },
  cold: { sun: 0xf3f7ff, strong: 2.5, above: 0xe2efff, sky: 0xbfd3e2 },
};

/** A device whose main pointer is a finger. */
export const TOUCH = matchMedia('(pointer: coarse)').matches;

/** The match counts z up the hill. On screen that is away from the viewer. */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 1, 1, 400);
  readonly renderer: THREE.WebGLRenderer;
  terrain: Terrain;
  private readonly sun = new THREE.DirectionalLight(0xfff1d8, 2.8);
  private readonly sky = new THREE.HemisphereLight(0xeaf4ff, 0x8a7c66, 1.35);
  private readonly fog = new THREE.Fog(0xcfe0ea, 90, 190);
  /** 1 shows the whole mountain. The valley can be seen from further away. */
  private most = 1;
  private shade = 0;
  private readonly focus = new THREE.Vector3();
  private readonly want = { x: 0, z: MIDDLE, zoom: 1 };
  private readonly now = { x: 0, z: MIDDLE, zoom: 1 };
  private readonly ray = new THREE.Raycaster();
  private fit = 60;

  constructor(canvas: HTMLCanvasElement, terrain: Terrain) {
    this.terrain = terrain;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(TOUCH ? 1.5 : 2, window.devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.background = new THREE.Color(0xcfe0ea);
    this.scene.fog = this.fog;

    this.scene.add(this.sky);
    const { sun } = this;
    sun.castShadow = true;
    // Phones draw everything on a small, hot chip.
    sun.shadow.mapSize.setScalar(TOUCH ? 1024 : 2048);
    const c = sun.shadow.camera;
    c.near = 5;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target);
    this.show(terrain);
    addEventListener('resize', () => this.resize());
  }

  /** Gives up sharpness and shadows for speed. */
  spare(level: number): void {
    const { sharp, shadows } = LEVELS[level]!;
    this.renderer.setPixelRatio(Math.min(TOUCH ? 1.5 : 2, window.devicePixelRatio) * sharp);
    this.sun.castShadow = shadows;
  }

  /** While the porter talks the whole picture sits lower by this share of the
   *  window: his box covered the squad on the top ledge. */
  private static readonly LOWER = 0.065;
  lower = false;
  private low = 0;

  private get big(): boolean { return this.terrain.half > FIELD_X; }

  /** Looks at another map, from where the left side starts. */
  show(terrain: Terrain, light: Light = 'day'): void {
    this.terrain = terrain;
    const l = LIGHT[light];
    this.sun.color.set(l.sun);
    this.sun.intensity = l.strong;
    this.sky.color.set(l.above);
    this.fog.color.set(l.sky);
    (this.scene.background as THREE.Color).set(l.sky);
    document.body.style.background = `#${this.fog.color.getHexString()}`;
    this.resize();
    if (this.big) this.look(-CAMP.x + 14, CAMP.z - 4, 1);
    else this.look(0, MIDDLE, 1);
  }

  resize(): void {
    const w = innerWidth;
    const h = innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    if (this.low) this.camera.setViewOffset(w, h, 0, -this.low * h, w, h);
    this.camera.updateProjectionMatrix();
    // Far enough back to see both homes, whatever the shape of the window.
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    const wide = (FIELD_X + 3.6) / (half * this.camera.aspect);
    const tall = 13.5 / half;
    this.fit = Math.max(wide, tall) + 4;
    // Up to a view of the whole map.
    this.most = this.big ? Math.max(1, ((this.terrain.half + 5) / (half * this.camera.aspect) + 4) / this.fit) : 1;
  }

  zoomBy(factor: number, at?: { x: number; z: number }): void {
    const before = this.want.zoom;
    this.want.zoom = Math.min(this.most, Math.max(0.28, before * factor));
    if (at && factor < 1) {
      const k = 1 - this.want.zoom / before;
      this.want.x += (at.x - this.want.x) * k;
      this.want.z += (at.z - this.want.z) * k;
    }
    this.pan(0, 0);
  }

  pan(dx: number, dz: number): void {
    if (this.big) {
      const { half, depth } = this.terrain;
      const seen = Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect * this.fit * this.want.zoom;
      const side = Math.max(0, half + 5 - seen);
      const end = Math.min(depth / 2 - 6, 10 * this.want.zoom);
      this.want.x = Math.min(side, Math.max(-side, this.want.x + dx));
      this.want.z = Math.min(depth - end, Math.max(end - 3, this.want.z + dz));
      return;
    }
    const room = 1 - this.want.zoom;
    const cx = FIELD_X * room;
    this.want.x = Math.min(cx, Math.max(-cx, this.want.x + dx));
    this.want.z = Math.min(MIDDLE + 18 * room, Math.max(MIDDLE - 13 * room, this.want.z + dz));
  }

  /** Straight to a view, for pictures. */
  look(x: number, z: number, zoom: number): void {
    Object.assign(this.want, { x, z, zoom });
    Object.assign(this.now, this.want);
  }

  /** Glides over to a place without coming closer. */
  goTo(x: number, z: number): void {
    this.want.x = x;
    this.want.z = z;
    this.pan(0, 0);
  }

  get zoom(): number { return this.now.zoom; }

  /** Is this spot in the window, and not under the squads and orders? */
  sees(x: number, z: number): boolean {
    const p = this.screen(x, z, 1);
    return p.x > 0 && p.x < innerWidth && p.y > 0 && p.y < innerHeight * 0.88;
  }

  /** The corners of the window on the ground, for the small map. */
  corners(): { x: number; z: number }[] {
    return [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) =>
      this.ground(u! * innerWidth, v! * innerHeight) ?? { x: (u! * 2 - 1) * 2 * this.terrain.half, z: this.terrain.depth + 9 });
  }

  /** Shadows only where the camera looks, or they would be a blur. */
  private light(d: number): void {
    const size = Math.ceil(Math.max(1, this.now.zoom) * 2) / 2;
    const c = this.sun.shadow.camera;
    if (size !== this.shade) {
      this.shade = size;
      c.left = -34 * size; c.right = 34 * size; c.top = 26 * size; c.bottom = -26 * size;
      c.far = 40 + 70 * size;
      c.updateProjectionMatrix();
    }
    const at = this.sun.target.position;
    if (this.big) {
      const snap = (v: number) => Math.round(v / SHADOW_STEP) * SHADOW_STEP;
      at.set(snap(this.now.x), 4 + this.terrain.height(0, 0), -snap(this.now.z + 3));
      this.fog.near = d + 40;
      this.fog.far = d + 150;
    } else {
      at.set(0, 4, -14);
      this.fog.near = 90;
      this.fog.far = 190;
    }
    this.sun.position.copy(at).addScaledVector(SUN, size);
    this.sun.target.updateMatrixWorld();
  }

  update(dt: number): void {
    const k = 1 - Math.exp(-dt * 9);
    this.now.x += (this.want.x - this.now.x) * k;
    this.now.z += (this.want.z - this.now.z) * k;
    this.now.zoom += (this.want.zoom - this.now.zoom) * k;
    const low = this.lower ? Stage.LOWER : 0;
    if (this.low !== low) {
      this.low += (low - this.low) * k;
      if (Math.abs(this.low - low) < 0.0005) this.low = low;
      if (this.low === 0) this.camera.clearViewOffset();
      else this.camera.setViewOffset(innerWidth, innerHeight, 0, -this.low * innerHeight, innerWidth, innerHeight);
    }
    const { x, z, zoom } = this.now;
    this.focus.set(x, this.terrain.height(x, z), -z);
    // The hill leans toward the viewer already. Any higher than this and it
    // looks flat, and hats hide the faces.
    const pitch = THREE.MathUtils.degToRad((this.big ? 30 : 22) + 10 * Math.min(1.8, zoom));
    const d = this.fit * zoom;
    this.light(d);
    this.camera.position.set(x, this.focus.y + Math.sin(pitch) * d, this.focus.z + Math.cos(pitch) * d);
    this.camera.lookAt(this.focus);
    this.camera.updateMatrixWorld();
  }

  /** The spot on the hill under a point of the window. */
  ground(px: number, py: number): { x: number; z: number } | null {
    this.ray.setFromCamera(
      new THREE.Vector2((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2), this.camera);
    const { origin: o, direction: d } = this.ray.ray;
    let step = 1;
    for (let t = 5; t < 320; t += step) {
      const x = o.x + d.x * t;
      const y = o.y + d.y * t;
      const z = -(o.z + d.z * t);
      if (y > this.terrain.height(x, z)) continue;
      if (step > 0.02) { t -= step; step /= 4; t -= step; continue; }
      return { x, z };
    }
    return null;
  }

  private readonly tmp = new THREE.Vector3();
  /** Window position of a point above the ground. */
  screen(x: number, z: number, up = 0): { x: number; y: number } {
    this.tmp.set(x, this.terrain.height(x, z) + up, -z).project(this.camera);
    return { x: ((this.tmp.x + 1) / 2) * innerWidth, y: ((1 - this.tmp.y) / 2) * innerHeight };
  }
}
