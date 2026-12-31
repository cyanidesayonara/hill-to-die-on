import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeRng } from '../sim/rng.ts';
import { paint } from './ground.ts';
import { COAT, COAT_LIGHT, COUNTRY, css } from './look.ts';

/** Where a camera stands and what it looks at. */
export interface Shot { from: [number, number, number]; to: [number, number, number]; fov?: number }
export interface Set {
  root: THREE.Group;
  shots: Record<string, Shot>;
  /** Height of the ground, for boots. */
  floor: (x: number, z: number) => number;
  sky: number;
  fog: [number, number];
  /** Things a scene can move or show, by name. */
  props: Record<string, THREE.Object3D>;
}
export type SetName = 'border' | 'studio' | 'offices' | 'table';

const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) =>
  paint(new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z), c);
const tube = (r0: number, r1: number, h: number, x: number, y: number, z: number, c: number) =>
  paint(new THREE.CylinderGeometry(r0, r1, h, 16).toNonIndexed().translate(x, y, z), c);
const ball = (r: number, x: number, y: number, z: number, c: number) =>
  paint(new THREE.SphereGeometry(r, 18, 12).toNonIndexed().translate(x, y, z), c);

function one(parts: THREE.BufferGeometry[], flat = false): THREE.Mesh {
  for (const p of parts) p.deleteAttribute('uv');
  const m = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: flat }));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Text and drawings for walls and signs. */
function board(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, glow = false): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = Math.round(w * 200); c.height = Math.round(h * 200);
  draw(c.getContext('2d')!, c.width, c.height);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow ? new THREE.MeshBasicMaterial({ map }) : new THREE.MeshLambertMaterial({ map }));
}

function words(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string): void {
  g.font = `${size}px "Franklin Gothic Medium", "Arial Narrow", Arial, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text, x, y);
}

/** The slope everybody is so fond of: gravel, snow and a view. */
function outdoors(floor: (x: number, z: number) => number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const ground = new THREE.PlaneGeometry(90, 70, 90, 70).rotateX(-Math.PI / 2);
  const p = ground.getAttribute('position');
  const col = new Float32Array(p.count * 3);
  const gravel = new THREE.Color(0xc4b8a2);
  const turf = new THREE.Color(0xa9b27c);
  const snow = new THREE.Color(0xf4f6f6);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    p.setY(i, floor(x, z));
    const n = Math.sin(x * 0.7 + z * 0.4) * Math.sin(z * 0.9 - x * 0.3);
    c.copy(gravel).lerp(turf, 0.35 + n * 0.3).lerp(snow, THREE.MathUtils.clamp((-z - 7 + n * 3) / 6, 0, 1));
    col.set([c.r, c.g, c.b], i * 3);
  }
  ground.setAttribute('color', new THREE.BufferAttribute(col, 3));
  ground.computeVertexNormals();
  const land = new THREE.Mesh(ground, new THREE.MeshLambertMaterial({ vertexColors: true }));
  land.receiveShadow = true;
  g.add(land);
  const rng = makeRng(seed);
  const peaks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) {
    const h = 11 + rng() * 15;
    const x = (i / 15 - 0.5) * 120;
    const z = -48 - rng() * 16;
    const cone = new THREE.ConeGeometry(h * 0.85, h, 7, 5).toNonIndexed();
    const q = cone.getAttribute('position');
    const colors = new Float32Array(q.count * 3);
    for (let k = 0; k < q.count; k++) {
      // The same corner has to go the same way in every facet.
      const j = Math.sin(q.getX(k) * 3.1 + i) * Math.sin(q.getZ(k) * 2.7 + q.getY(k));
      q.setX(k, q.getX(k) + j * 0.9);
      c.set(0x8b929b).lerp(snow, q.getY(k) + j * 2 > h * 0.08 ? 1 : 0.12);
      colors.set([c.r, c.g, c.b], k * 3);
    }
    cone.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    peaks.push(cone.translate(x, h / 2 - 3, z));
  }
  const far = one(peaks, true);
  far.castShadow = false;
  g.add(far);
  const stones: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 46; i++) {
    const x = (rng() - 0.5) * 30;
    const z = -rng() * 18 + 3;
    if (Math.abs(x) < 5.5 && z > -3.5) continue;
    const r = 0.18 + rng() * 0.75;
    stones.push(paint(new THREE.IcosahedronGeometry(r, 0).scale(1, 0.75, 1).rotateY(rng() * 6).translate(x, floor(x, z) + r * 0.25, z), 0x918d88));
  }
  g.add(one(stones, true));
  return g;
}

/** Posts and tape from front to back, where the pebble lies. */
function line(floor: (x: number, z: number) => number, from: number, to: number, gap = 1.7): THREE.Group {
  const g = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];
  for (let z = from; z <= to; z += gap) {
    const y = floor(0, z);
    parts.push(tube(0.06, 0.06, 1.05, 0, y + 0.52, z, 0xffffff), ball(0.12, 0, y + 1.1, z, 0xe24b2c), tube(0.17, 0.22, 0.12, 0, y + 0.06, z, 0x3b3b3b));
    if (z + gap > to) break;
    for (let i = 0; i < 6; i++) {
      const at = z + (i + 0.5) * (gap / 6);
      parts.push(box(0.02, 0.15, gap / 6, 0, floor(0, at) + 0.92 - Math.sin(((i + 0.5) / 6) * Math.PI) * 0.13, at, i % 2 ? 0xe24b2c : 0xfbfbf6));
    }
  }
  g.add(one(parts));
  return g;
}

function armchair(side: 0 | 1): THREE.Mesh {
  const c = 0x7b3f2b;
  const brass = 0xf0c33c;
  return one([box(1.7, 0.34, 1.3, 0, 0.42, 0, c), box(1.75, 1.5, 0.3, 0, 1.0, -0.62, c), box(0.3, 0.85, 1.3, -0.86, 0.6, 0, c), box(0.3, 0.85, 1.3, 0.86, 0.6, 0, c),
    box(1.2, 0.16, 1.0, 0, 0.66, 0.05, COAT[side]), ...[-0.7, 0.7].flatMap((x) => [ball(0.08, x, 0.12, 0.5, brass), ball(0.08, x, 0.12, -0.5, brass), ball(0.09, x * 1.15, 1.8, -0.62, brass)])]);
}

function pebble(): THREE.Mesh {
  const m = one([paint(new THREE.IcosahedronGeometry(0.15, 1).scale(1.2, 0.8, 1), 0x6f7a80)]);
  return m;
}

function border(): Set {
  const floor = (x: number, z: number) => 0.12 * Math.sin(x * 0.5) * Math.sin(z * 0.4) + Math.max(0, -z - 4) * 0.22 + Math.max(0, Math.abs(x) - 6) * 0.14;
  const root = outdoors(floor, 5);
  root.add(line(floor, -7, 1.3));
  const props: Record<string, THREE.Object3D> = {};
  const stone = pebble();
  stone.position.set(0, floor(0, 1.7) + 0.1, 1.72);
  props.pebble = stone;
  root.add(stone);
  for (const side of [0, 1] as const) {
    const x = side === 0 ? -3.4 : 3.4;
    const chair = armchair(side);
    chair.position.set(x, floor(x, -1.2), -1.2);
    chair.rotation.y = side === 0 ? 0.75 : -0.75;
    props[`chair${side}`] = chair;
    root.add(chair);
    const flag = new THREE.Group();
    flag.add(one([tube(0.05, 0.05, 3.4, 0, 1.7, 0, 0xd8d2c2)]));
    const cloth = board(1.5, 0.95, (g, w, h) => {
      // One country is a ball, the other a box. That is all the flag says.
      g.fillStyle = css(COAT_LIGHT[side]); g.fillRect(0, 0, w, h);
      g.fillStyle = '#fbfbf6';
      if (side === 0) { g.beginPath(); g.arc(w / 2, h / 2, h * 0.3, 0, 7); g.fill(); } else g.fillRect(w / 2 - h * 0.27, h * 0.23, h * 0.54, h * 0.54);
    });
    (cloth.material as THREE.Material).side = THREE.DoubleSide;
    cloth.position.set(0.78, 2.9, 0);
    flag.add(cloth);
    const fx = side === 0 ? -5.4 : 5.4;
    flag.position.set(fx, floor(fx, -2.4), -2.4);
    root.add(flag);
  }
  return {
    root, floor, props, sky: 0xcfe0ea, fog: [30, 95],
    shots: {
      wide: { from: [0, 2.6, 11.5], to: [0, 1.35, 0], fov: 32 },
      pebble: { from: [0.9, 0.7, 3.9], to: [0, 0.3, 1.5], fov: 24 },
      left: { from: [0.2, 1.9, 4.4], to: [-2.9, 1.75, -0.4], fov: 32 },
      right: { from: [-0.2, 1.9, 4.4], to: [2.9, 1.75, -0.4], fov: 32 },
      middle: { from: [0, 2.0, 8.0], to: [0, 1.45, 0.4], fov: 27 },
      low: { from: [0, 0.45, 5.4], to: [0, 1.5, 0], fov: 38 },
      high: { from: [0, 9, 13], to: [0, 0, -2], fov: 34 },
    },
  };
}

function studio(): Set {
  const root = new THREE.Group();
  const floor = () => 0;
  const desk: THREE.BufferGeometry[] = [box(30, 0.1, 20, 0, -0.05, 0, 0x4a5058), box(3.6, 0.85, 0.9, 0, 0.42, 1.1, 0xe7dfca), box(3.8, 0.08, 1.05, 0, 0.88, 1.1, 0x2a2d31), box(3.62, 0.16, 0.92, 0, 0.2, 1.11, 0xb8341b)];
  // A mug, a pile of paper and a globe with one country on each half.
  desk.push(tube(0.07, 0.07, 0.15, -1.2, 0.99, 1.2, 0xffffff), ...[0, 1, 2, 3].map((i) => box(0.36, 0.015, 0.26, 1.0 + i * 0.012, 0.93 + i * 0.016, 1.2, 0xfbfbf6)));
  root.add(one(desk));
  const globe = one([paint(new THREE.SphereGeometry(0.2, 20, 14, 0, Math.PI).toNonIndexed(), COAT_LIGHT[0]), paint(new THREE.SphereGeometry(0.2, 20, 14, Math.PI, Math.PI).toNonIndexed(), COAT_LIGHT[1])]);
  globe.position.set(1.52, 1.16, 1.1);
  root.add(globe);
  const wall = board(11, 5.2, (g, w, h) => {
    g.fillStyle = '#1f3442'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgb(255 255 255 / 0.08)';
    for (let i = 0; i < 26; i++) { g.beginPath(); g.moveTo((i * w) / 25, 0); g.lineTo((i * w) / 25, h); g.stroke(); }
    // The map: two countries and the only thing between them.
    const mid = (y: number) => w / 2 + Math.sin(y / 52) * 26 + Math.sin(y / 19) * 9;
    for (const side of [0, 1] as const) {
      g.fillStyle = css(COAT[side]);
      g.beginPath();
      const out = side === 0 ? w * 0.13 : w * 0.87;
      for (let y = h * 0.16; y <= h * 0.8; y += 6) g.lineTo(mid(y), y);
      for (let y = h * 0.8; y >= h * 0.16; y -= 6) g.lineTo(out + Math.sin(y / 33 + side) * 40, y);
      g.fill();
    }
    g.strokeStyle = '#fbfbf6'; g.lineWidth = 7; g.setLineDash([24, 15]);
    g.beginPath();
    for (let y = h * 0.16; y <= h * 0.8; y += 6) g.lineTo(mid(y), y);
    g.stroke();
    words(g, COUNTRY[0], w * 0.27, h * 0.3, 62, '#fbfbf6');
    words(g, COUNTRY[1], w * 0.73, h * 0.3, 62, '#fbfbf6');
    words(g, 'THE PEBBLE NEWS, LIVE', w / 2, h * 0.92, 58, '#f0c33c');
  }, true);
  wall.position.set(0, 2.5, -2.4);
  root.add(wall);
  const screens: Record<string, THREE.Object3D> = { globe };
  return {
    root, floor, props: screens, sky: 0x24282e, fog: [20, 60],
    shots: {
      desk: { from: [0, 1.75, 6.4], to: [0, 1.55, 0.4], fov: 30 },
      close: { from: [0.5, 1.75, 4.0], to: [0, 1.6, 0.4], fov: 28 },
      side: { from: [3.6, 2.0, 4.6], to: [-0.2, 1.4, 0.3], fov: 32 },
      low: { from: [-1.7, 1.15, 4.0], to: [0.15, 1.6, 0.3], fov: 32 },
    },
  };
}

/** Two ministries with one wall between them. Everything in them is the same. */
function offices(): Set {
  const root = new THREE.Group();
  const props: Record<string, THREE.Object3D> = {};
  const parts: THREE.BufferGeometry[] = [box(0.35, 5.2, 6.4, 0, 2.6, 0.4, 0xd8cfb8), box(0.36, 0.3, 6.41, 0, 0.15, 0.4, 0x5b4632)];
  for (const side of [0, 1] as const) {
    const s = side === 0 ? -1 : 1;
    const x = s * 3.1;
    parts.push(box(6, 0.1, 6.4, s * 3.18, -0.05, 0.4, 0x8a6a4a), box(6, 5.2, 0.2, s * 3.18, 2.6, -2.8, side === 0 ? 0xa9c6c4 : 0xb9a3b6), box(6, 0.3, 0.24, s * 3.18, 0.15, -2.8, 0x5b4632));
    // Desk, tray, stamp pad, files up to here and the one book of law.
    parts.push(box(2.6, 0.1, 1.15, x, 0.98, 0.9, 0x5b3522), box(2.4, 0.9, 0.12, x, 0.5, 1.36, 0x6d4029), box(0.12, 0.95, 1.0, x - 1.18, 0.48, 0.9, 0x5b3522), box(0.12, 0.95, 1.0, x + 1.18, 0.48, 0.9, 0x5b3522));
    parts.push(box(0.4, 0.04, 0.32, x + s * 0.1, 1.05, 1.1, 0xfbfbf6), box(0.3, 0.05, 0.2, x - s * 0.55, 1.05, 1.15, 0xb8341b));
    for (let i = 0; i < 13; i++) parts.push(box(0.5, 0.09, 0.62, x + s * 0.95 + Math.sin(i * 2.1) * 0.03, 1.08 + i * 0.095, 0.85, [0xe7dfca, 0xc9b88f, 0xb5452f, 0x7f9a86][i % 4]!));
    for (let i = 0; i < 26; i++) parts.push(box(0.16, 0.5 + (i % 3) * 0.05, 0.35, s * (1.0 + (i % 13) * 0.19), 0.6 + Math.floor(i / 13) * 0.75, -2.5, [0x8d4b36, 0x44606b, 0xc0a767, 0x6a7a55][i % 4]!));
    parts.push(box(2.7, 0.08, 0.42, s * 2.15, 0.28, -2.5, 0x5b4632), box(2.7, 0.08, 0.42, s * 2.15, 1.04, -2.5, 0x5b4632));
    // The portrait on the wall is of the wall's own ministry.
    const frame = board(1.5, 1.15, (g, w, h) => {
      g.fillStyle = '#f5f0e3'; g.fillRect(0, 0, w, h);
      g.fillStyle = css(COAT_LIGHT[side]); g.fillRect(12, 12, w - 24, h - 24);
      g.fillStyle = '#7a7f85';
      g.beginPath(); g.ellipse(w / 2, h * 0.46, w * 0.2, h * 0.19, 0, 0, 7); g.fill();
      words(g, 'THE PEBBLE', w / 2, h * 0.79, 27, '#26231f');
    });
    frame.position.set(s * 4.3, 3.1, -2.68);
    const sign = board(2.5, 0.42, (g, w, h) => { g.fillStyle = '#26231f'; g.fillRect(0, 0, w, h); words(g, `MINISTRY OF GRAVEL`, w / 2, h / 2, 40, '#f5f0e3'); });
    sign.position.set(s * 2.0, 2.75, -2.68);
    const phone = one([box(0.34, 0.12, 0.26, 0, 0.06, 0, 0xb8341b), box(0.42, 0.08, 0.1, 0, 0.17, 0, 0xb8341b)]);
    phone.position.set(x - s * 0.95, 1.03, 1.05);
    props[`phone${side}`] = phone;
    root.add(frame, sign, phone);
  }
  root.add(one(parts));
  const far = 3.1;
  return {
    root, floor: () => 0, props, sky: 0x2a2c30, fog: [30, 90],
    shots: {
      both: { from: [0, 2.7, 9.0], to: [0, 1.95, 0], fov: 33 },
      left: { from: [-far + 0.5, 1.95, 6.0], to: [-far, 1.6, 0], fov: 30 },
      right: { from: [far - 0.5, 1.95, 6.0], to: [far, 1.6, 0], fov: 30 },
      closeLeft: { from: [-far + 0.75, 1.95, 4.7], to: [-far, 1.9, 0], fov: 27 },
      closeRight: { from: [far - 0.75, 1.95, 4.7], to: [far, 1.9, 0], fov: 27 },
    },
  };
}

/** One long table, exactly half of it in each country. */
function table(): Set {
  const floor = (x: number, z: number) => 0.08 * Math.sin(x * 0.6) * Math.sin(z * 0.5) + Math.max(0, -z - 4) * 0.25 + Math.max(0, Math.abs(x) - 7) * 0.12;
  const root = outdoors(floor, 9);
  root.add(line(floor, -7, -1.4));
  const parts: THREE.BufferGeometry[] = [box(7.4, 0.1, 1.5, 0, 0.98, 0, 0x5b3522)];
  for (const x of [-3.4, -1.2, 1.2, 3.4]) parts.push(box(0.12, 0.95, 1.1, x, 0.48, 0, 0x4a2a1a));
  parts.push(box(3.7, 0.02, 1.52, -1.85, 1.04, 0, COAT_LIGHT[0]), box(3.7, 0.02, 1.52, 1.85, 1.04, 0, COAT_LIGHT[1]), box(0.06, 0.03, 1.54, 0, 1.045, 0, 0xfbfbf6));
  // Two of everything, and one more flag than there is room for.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) parts.push(tube(0.05, 0.05, 0.16, s * (0.6 + i * 0.75), 1.12, 0.35, 0xffffff));
    parts.push(ball(0.16, s * 1.7, 1.18, -0.2, 0xd9c7a0), tube(0.02, 0.02, 0.6, s * 0.45, 1.34, -0.3, 0xd8d2c2), box(0.3, 0.2, 0.02, s * 0.45 + 0.15, 1.54, -0.3, COAT[s === -1 ? 0 : 1]));
  }
  root.add(one(parts));
  const treaty = board(0.62, 0.84, (g, w, h) => {
    g.fillStyle = '#fbfbf6'; g.fillRect(0, 0, w, h);
    words(g, 'TREATY', w / 2, 24, 22, '#26231f');
    g.fillStyle = '#8d877b';
    for (let i = 0; i < 9; i++) g.fillRect(16, 46 + i * 10, w - 32 - (i % 3) * 14, 3);
    g.fillStyle = '#b8341b'; g.beginPath(); g.arc(w * 0.72, h * 0.86, 13, 0, 7); g.fill();
  });
  treaty.rotation.x = -Math.PI / 2;
  treaty.position.set(0, 1.07, 0.15);
  root.add(treaty);
  return {
    root, floor, props: { treaty }, sky: 0xf0cfae, fog: [30, 95],
    shots: {
      wide: { from: [0, 3.0, 11.8], to: [0, 1.35, 0], fov: 33 },
      left: { from: [-0.4, 2.0, 4.3], to: [-2.7, 1.6, -0.6], fov: 30 },
      right: { from: [0.4, 2.0, 4.3], to: [2.7, 1.6, -0.6], fov: 30 },
      treaty: { from: [0, 2.5, 2.3], to: [0, 1.05, 0.05], fov: 34 },
      middle: { from: [0, 1.95, 5.4], to: [0, 1.4, 0], fov: 33 },
      along: { from: [-7.6, 2.4, 3.0], to: [1.5, 1.2, -0.3], fov: 32 },
      high: { from: [0, 8, 14], to: [0, 1.6, -4], fov: 38 },
    },
  };
}

const MAKE: Record<SetName, () => Set> = { border, studio, offices, table };
export const makeSet = (name: SetName): Set => MAKE[name]();
