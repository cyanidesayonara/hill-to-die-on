import * as THREE from 'three';
import type { Terrain } from '../sim/terrain.ts';
import { FIELD_X } from '../sim/tuning.ts';

/** What the camera looks at. Below the middle of the field, because the orders
 *  cover the bottom of the window. */
const MIDDLE = 10.5;

/** A device whose main pointer is a finger. */
export const TOUCH = matchMedia('(pointer: coarse)').matches;

/** The match counts z up the hill. On screen that is away from the viewer. */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 1, 1, 400);
  readonly renderer: THREE.WebGLRenderer;
  readonly terrain: Terrain;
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
    this.scene.fog = new THREE.Fog(0xcfe0ea, 90, 190);

    this.scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x8a7c66, 1.35));
    const sun = new THREE.DirectionalLight(0xfff1d8, 2.8);
    sun.position.set(-30, 34, -4);
    sun.target.position.set(0, 4, -14);
    sun.castShadow = true;
    // Phones draw everything on a small, hot chip.
    sun.shadow.mapSize.setScalar(TOUCH ? 1024 : 2048);
    const c = sun.shadow.camera;
    c.left = -34; c.right = 34; c.top = 26; c.bottom = -26; c.near = 5; c.far = 110;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target);
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize(): void {
    const w = innerWidth;
    const h = innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    // Far enough back to see both homes, whatever the shape of the window.
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    const wide = (FIELD_X + 3.6) / (half * this.camera.aspect);
    const tall = 13.5 / half;
    this.fit = Math.max(wide, tall) + 4;
  }

  zoomBy(factor: number, at?: { x: number; z: number }): void {
    const before = this.want.zoom;
    this.want.zoom = Math.min(1, Math.max(0.28, before * factor));
    if (at && factor < 1) {
      const k = 1 - this.want.zoom / before;
      this.want.x += (at.x - this.want.x) * k;
      this.want.z += (at.z - this.want.z) * k;
    }
    this.pan(0, 0);
  }

  pan(dx: number, dz: number): void {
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

  get zoom(): number { return this.now.zoom; }

  update(dt: number): void {
    const k = 1 - Math.exp(-dt * 9);
    this.now.x += (this.want.x - this.now.x) * k;
    this.now.z += (this.want.z - this.now.z) * k;
    this.now.zoom += (this.want.zoom - this.now.zoom) * k;
    const { x, z, zoom } = this.now;
    this.focus.set(x, this.terrain.height(x, z), -z);
    // The hill leans toward the viewer already. Any higher than this and it
    // looks flat, and hats hide the faces.
    const pitch = THREE.MathUtils.degToRad(22 + 10 * zoom);
    const d = this.fit * zoom;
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
    for (let t = 5; t < 250; t += step) {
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
