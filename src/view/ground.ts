import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Match } from '../sim/match.ts';
import { makeRng } from '../sim/rng.ts';
import { blocked, toRoad } from '../sim/valley.ts';
import { BEHIND, COAT } from './look.ts';

/** Meters between two posts, and between two corners of the tape. */
const POST_GAP = 2.8;
const TAPE_GAP = 0.47;
/** Meters between the corners of the ground. A rock face is 2.8 m wide. */
const FINE = 0.6;
/** Meters a corner of bare rock sticks out. More, and boots sink into it. */
const ROUGH = 0.16;

/** Grid lines from one stop to the next, each stretch with its own spacing. */
function lines(stops: [number, number][]): number[] {
  const out: number[] = [];
  stops.forEach(([from, gap], i) => {
    const to = stops[i + 1]?.[0];
    if (to === undefined) { out.push(from); return; }
    const n = Math.round((to - from) / gap);
    for (let k = 0; k < n; k++) out.push(from + ((to - from) * k) / n);
  });
  return out;
}

/** Smooth bumps for color only. The hill the match knows has none. */
function patch(x: number, z: number): number {
  return (
    Math.sin(x * 0.31 + z * 0.17) * Math.sin(z * 0.43 - x * 0.11) * 0.5 +
    Math.sin(x * 0.9 + 1.7) * Math.sin(z * 1.1 + x * 0.35) * 0.3 +
    Math.sin(x * 2.3 + z * 1.9) * Math.sin(z * 2.7 - x * 1.3) * 0.2
  );
}

export class Ground {
  private readonly border: { value: Float32Array };
  private readonly postCount: number;
  private readonly tapeSteps: number;
  private readonly posts: THREE.InstancedMesh;
  private readonly tape: THREE.Mesh;
  private readonly tapePoints: THREE.BufferAttribute;
  private readonly postX = new Float64Array(99);
  private readonly postSpeed = new Float64Array(99);
  private readonly dummy = new THREE.Object3D();
  private readonly match: Match;

  constructor(scene: THREE.Scene, match: Match) {
    this.match = match;
    const { depth } = match.terrain;
    this.border = { value: new Float32Array(depth + 1) };
    this.postCount = Math.round(depth / POST_GAP) + 1;
    this.tapeSteps = Math.round(depth / TAPE_GAP);
    const { postCount: POST_COUNT, tapeSteps: TAPE_STEPS } = this;
    const hill = this.makeHill();
    hill.renderOrder = BEHIND;
    scene.add(hill);
    this.makeEdges(scene);

    const pole = new THREE.CylinderGeometry(0.07, 0.07, 1.25, 8).translate(0, 0.62, 0);
    const knob = new THREE.SphereGeometry(0.14, 10, 8).translate(0, 1.3, 0);
    const foot = new THREE.CylinderGeometry(0.2, 0.26, 0.14, 10).translate(0, 0.07, 0);
    paint(pole, 0xffffff); paint(knob, 0xe24b2c); paint(foot, 0x3b3b3b);
    this.posts = new THREE.InstancedMesh(
      mergeGeometries([pole.toNonIndexed(), knob.toNonIndexed(), foot.toNonIndexed()]),
      new THREE.MeshLambertMaterial({ vertexColors: true }), POST_COUNT);
    this.posts.castShadow = true;
    this.posts.frustumCulled = false;
    scene.add(this.posts);

    const g = new THREE.BufferGeometry();
    this.tapePoints = new THREE.BufferAttribute(new Float32Array((TAPE_STEPS + 1) * 6), 3);
    this.tapePoints.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.tapePoints);
    const uv: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= TAPE_STEPS; i++) {
      uv.push(i * 0.43, 0, i * 0.43, 1);
      if (i < TAPE_STEPS) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    this.tape = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: stripes(), side: THREE.DoubleSide }));
    this.tape.frustumCulled = false;
    scene.add(this.tape);
  }

  private makeHill(): THREE.Mesh {
    const { terrain } = this.match;
    const { half: FIELD_X, depth: FIELD_Z } = terrain;
    const valley = terrain.kind === 'valley';
    const meadow = terrain.kind === 'meadow';
    const frozen = new THREE.Color(0xc3e2ee);
    const deep = new THREE.Color(0x8fc3da);
    // Fine where people stand, coarse where nobody does.
    const xs = lines([[-FIELD_X - 54, 2], [-FIELD_X - 2, FINE], [FIELD_X + 2, 2], [FIELD_X + 54, 2]]);
    const zs = lines([[-14, 1.5], [-2, FINE], [FIELD_Z + 2, 1.2], [FIELD_Z + 50, 1]]);
    const nx = xs.length - 1;
    const nz = zs.length - 1;
    const pos: number[] = [];
    const col: number[] = [];
    const stone: number[] = [];
    const index: number[] = [];
    const gravel = new THREE.Color(0xc4b8a2);
    const dirt = new THREE.Color(0xb0a18a);
    const grass = new THREE.Color(0xb0b08c);
    const snow = new THREE.Color(0xf4f6f6);
    const rock = new THREE.Color(0x8d8b8a);
    const turf = new THREE.Color(0xa9b27c);
    const road = new THREE.Color(0xe6d6b2);
    const c = new THREE.Color();
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) {
        // Outside the field corners fall together three by three, so that the
        // mountain behind has facets and not pleats.
        const far = zs[j]! < -1.9 || zs[j]! > FIELD_Z + 1.9;
        const wide = Math.abs(xs[i]!) > FIELD_X + 1.9;
        const ci = far && !wide ? Math.round(i / 5) * 5 : i;
        const cj = wide && !far ? Math.round(j / 4) * 4 : j;
        const x = xs[ci]!;
        const z = zs[cj]!;
        const rough = (makeRng(ci * 977 + cj)() - 0.5) * 2;
        const p = patch(x, z);
        const above = Math.max(0, z - FIELD_Z - 0.5);
        const beside = Math.max(0, Math.abs(x) - FIELD_X - 7);
        const below = Math.max(0, -1.5 - z);
        let y = terrain.height(x, z);
        y += above * (0.75 + 0.35 * patch(x * 0.35, z * 0.3)) + Math.min(1, above / 4) * patch(x * 1.4, z) * 1.6;
        y += beside * 0.35 * (1 + patch(z * 0.4, x * 0.3)) - below * 0.7;
        c.copy(gravel).lerp(p > 0.12 ? grass : dirt, Math.min(0.75, Math.abs(p) * 1.6));
        // Bare rock where it is too steep for anything to grow, turf on the
        // ledges. That is how you see from above where a squad can stand.
        const [gx, gz] = terrain.grade(x, z);
        const steep = Math.hypot(gx, gz);
        const wall = valley && blocked(x, z);
        const bare = wall ? 1 : THREE.MathUtils.smoothstep(steep + p * 0.12, valley ? 0.5 : 0.35, valley ? 0.85 : 0.7);
        const outside = above + beside + below > 0.5;
        stone.push(outside ? THREE.MathUtils.clamp(Math.max(bare, above / 2), 0, 1) : bare);
        pos.push(x, y + rough * (above > 1 ? 1.1 : outside ? 0.3 : wall ? 0.7 : ROUGH * bare), -z);
        c.lerp(turf, (1 - bare) * (meadow ? 0.8 : 0.45));
        if (terrain.ice) c.lerp(snow, (1 - bare) * 0.55).lerp(p > 0 ? frozen : deep, terrain.ice(x, z));
        if (wall) c.lerp(snow, THREE.MathUtils.clamp((y - z * 0.07) / 3.2 - 1.2 + rough * 0.5 + p * 0.5, 0, 1));
        else if (valley) c.lerp(road, 1 - THREE.MathUtils.smoothstep(toRoad(x, z), 0.8, 1.7));
        if (above > 0) c.lerp(rock, Math.min(1, above / 3));
        const white = above / 16 + beside / 26 + p * 0.4 - 0.15;
        if (above + beside > 0.5) c.lerp(snow, THREE.MathUtils.clamp(white * 2.4, 0, 1));
        if (below > 0) c.lerp(snow, Math.min(1, below / 1.5));
        col.push(c.r, c.g, c.b);
        if (i < nx && j < nz) {
          const a = j * (nx + 1) + i;
          index.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('stone', new THREE.Float32BufferAttribute(stone, 1));
    g.setIndex(index);
    g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    // The ground itself shows whose it is, so the state of the war can be
    // read without finding a single post. Ground taken since the start is
    // hatched, and the old line stays as chalk dashes.
    m.onBeforeCompile = (s) => {
      s.uniforms.uBorder = this.border;
      s.uniforms.uLeft = { value: new THREE.Color(COAT[0]) };
      s.uniforms.uRight = { value: new THREE.Color(COAT[1]) };
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float stone;\nvarying float vStone;\nvarying vec3 vSpot;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;\nvStone = stone;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vSpot;
          varying float vStone;
          uniform float uBorder[${FIELD_Z + 1}];
          uniform vec3 uLeft;
          uniform vec3 uRight;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          // Rock has a hard edge and hard faces, like the stones around it.
          float bare = step(0.5, vStone);
          float snowy = smoothstep(0.86, 0.93, min(diffuseColor.g, diffuseColor.b));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.235, 0.215, 0.2), bare * (1.0 - snowy));
          float up = clamp(-vSpot.z, 0.0, ${(FIELD_Z - 0.001).toFixed(3)});
          int at = int(floor(up));
          float line = mix(uBorder[at], uBorder[at + 1], fract(up));
          float x = vSpot.x;
          float inside = step(abs(x), ${FIELD_X.toFixed(1)}) * step(-0.6, -vSpot.z) * step(-vSpot.z, ${(FIELD_Z + 0.4).toFixed(1)});
          vec3 owner = x < line ? uLeft : uRight;
          float taken = step(min(0.0, line), x) * step(x, max(0.0, line));
          float hatch = smoothstep(0.35, 0.45, abs(fract((x + vSpot.z) * 0.55) - 0.5) * 2.0);
          float tint = 0.24 + taken * (0.14 + 0.24 * hatch);
          diffuseColor.rgb = mix(diffuseColor.rgb, owner, tint * inside * (1.0 - 0.45 * bare));
          // Contour lines, one per half meter of height, as on a map. They are
          // the quickest way to see where downhill is.
          float level = vSpot.y * 2.0;
          float w = fwidth(level);
          float bold = 1.0 - step(0.5, mod(floor(level + 0.5), 4.0));
          float contour = 1.0 - smoothstep(w * (0.6 + bold), w * (1.4 + bold), abs(fract(level + 0.5) - 0.5));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.16, 0.12), contour * inside * (0.28 + 0.14 * bold));
          float chalk = (1.0 - smoothstep(0.07, 0.12, abs(x))) * step(fract(up * 0.7), 0.6);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.97), chalk * inside * 0.85);`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if (vStone > 0.5 || inside < 0.5) normal = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));`);
    };
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    return mesh;
  }

  /** The field ends at things that would stop a person: rocks above and
   *  beside it, a snowdrift below to catch whoever comes rolling. */
  private makeEdges(scene: THREE.Scene): void {
    const { terrain } = this.match;
    const { half: FIELD_X, depth: FIELD_Z } = terrain;
    const rng = makeRng(11);
    const rocks: THREE.Matrix4[] = [];
    const drifts: THREE.Matrix4[] = [];
    const d = this.dummy;
    const put = (list: THREE.Matrix4[], x: number, z: number, sx: number, sy: number, sz: number) => {
      d.position.set(x, terrain.height(x, z) + sy * 0.12, -z);
      d.rotation.set(rng() * 0.4, rng() * 6.3, rng() * 0.4);
      d.scale.set(sx, sy, sz);
      d.updateMatrix();
      list.push(d.matrix.clone());
    };
    for (let x = -FIELD_X; x <= FIELD_X; x += 1.15) {
      const s = 0.65 + rng() * 0.6;
      put(rocks, x, FIELD_Z + 0.5 + rng() * 0.4, s, s * 0.9, s);
      const w = 0.8 + rng() * 0.5;
      put(drifts, x, -0.5 - rng() * 0.3, w, 0.32 + rng() * 0.16, w * 0.8);
    }
    for (const side of [-1, 1]) {
      for (let z = 0; z <= FIELD_Z; z += 1.3) {
        const s = 0.4 + rng() * 0.35;
        put(rocks, side * (FIELD_X + 0.3 + rng() * 0.3), z, s, s * 0.8, s);
      }
    }
    for (let i = 0; i < FIELD_X * 4.5; i++) {
      const x = (rng() - 0.5) * FIELD_X * 6;
      const z = FIELD_Z + 3 + rng() * 9;
      const s = 0.4 + rng() * 1.1;
      put(rocks, x, z, s, s, s);
    }
    // Boulders at the foot of the rock, so that it does not end like a wall.
    if (terrain.kind === 'valley') {
      for (let z = 1; z < FIELD_Z; z += 1.7) {
        for (let x = -FIELD_X; x < FIELD_X; x += 1.7) {
          if (!blocked(x, z) || (blocked(x + 1.7, z) && blocked(x - 1.7, z) && blocked(x, z + 1.7) && blocked(x, z - 1.7))) continue;
          const s = 0.5 + rng() * 0.7;
          put(rocks, x, z, s, s * 0.8, s);
        }
      }
    }
    const add = (list: THREE.Matrix4[], color: number, flat: boolean, detail: number) => {
      const m = new THREE.InstancedMesh(
        new THREE.IcosahedronGeometry(1, detail), new THREE.MeshLambertMaterial({ color, flatShading: flat }), list.length);
      list.forEach((mat, i) => m.setMatrixAt(i, mat));
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.renderOrder = BEHIND;
      scene.add(m);
    };
    add(rocks, 0x918d88, true, 0);
    add(drifts, 0xf7f9fa, false, 2);
  }

  update(dt: number, time: number): void {
    const { match, postCount: POST_COUNT, tapeSteps: TAPE_STEPS } = this;
    const FIELD_Z = match.terrain.depth;
    this.border.value.set(match.border);
    const d = this.dummy;
    for (let i = 0; i < POST_COUNT; i++) {
      const z = (i / (POST_COUNT - 1)) * (FIELD_Z - 0.6) + 0.3;
      const x = match.borderAt(z);
      const v = dt > 0 ? (x - this.postX[i]!) / dt : 0;
      this.postSpeed[i]! += (v - this.postSpeed[i]!) * Math.min(1, dt * 8);
      this.postX[i] = x;
      const s = this.postSpeed[i]!;
      const busy = Math.min(1, Math.abs(s) * 1.6);
      // Posts shuffle along on their own little hops.
      const hop = Math.abs(Math.sin(time * 9 + i * 1.3)) * busy;
      d.position.set(x, match.terrain.height(x, z) + hop * 0.32, -z);
      d.rotation.set(0, 0, -Math.sign(s) * busy * 0.22 + Math.sin(time * 9 + i) * busy * 0.12);
      d.scale.setScalar(1);
      d.updateMatrix();
      this.posts.setMatrixAt(i, d.matrix);
    }
    this.posts.instanceMatrix.needsUpdate = true;
    const p = this.tapePoints.array as Float32Array;
    for (let i = 0; i <= TAPE_STEPS; i++) {
      const u = i / TAPE_STEPS;
      const z = u * (FIELD_Z - 0.6) + 0.3;
      const x = match.borderAt(z);
      const sag = Math.abs(Math.sin(u * (POST_COUNT - 1) * Math.PI)) * 0.16;
      const y = match.terrain.height(x, z) + 1.08 - sag + Math.sin(time * 3 + u * 40) * 0.02;
      p.set([x, y, -z, x, y - 0.22, -z], i * 6);
    }
    this.tapePoints.needsUpdate = true;
  }
}

export function paint(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const c = new THREE.Color(color);
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

function stripes(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 16;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fbfbf6'; g.fillRect(0, 0, 64, 16);
  g.fillStyle = '#e24b2c';
  g.beginPath(); g.moveTo(8, 16); g.lineTo(24, 0); g.lineTo(56, 0); g.lineTo(40, 16); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
