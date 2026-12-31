import * as THREE from 'three';
import { FAVORS, type Favor } from '../sim/show.ts';
import type { Command, Match, Side, Squad } from '../sim/match.ts';
import { shoveAt } from '../sim/players.ts';
import { BUILD } from '../sim/tuning.ts';
import type { Crowd } from './crowd.ts';
import { COAT_LIGHT } from './look.ts';
import type { Stage } from './stage.ts';

type Spot = { x: number; z: number };
export type Kind = 'push' | 'hold' | 'brace' | 'fallback';
const KEYS: Record<string, Kind> = { KeyQ: 'push', KeyW: 'hold', KeyE: 'brace', KeyR: 'fallback' };
/** A drag shorter than this is a click. */
const CLICK_PIXELS = 6;
const LINE_METERS = 1.5;
/** Meters from the middle that squads sent somewhere together end up. */
const TOGETHER = 9;
/** Seconds between two orders to a squad that is after somebody. */
const CHASE_EVERY = 0.5;
/** Stands in for a mouse button while a finger drags a squad. */
const CARRY = 9;

/** The mouse, the keys and the marks they leave on the ground. */
export class Controls {
  readonly selected = new Set<number>();
  /** Squads told to go for a squad keep after it until told otherwise. */
  readonly chase = new Map<number, number>();
  private readonly match: Match;
  private readonly stage: Stage;
  private readonly crowd: Crowd;
  private readonly side: Side = 0;
  private readonly box: HTMLElement;
  private down: { x: number; y: number; button: number; spot: Spot | null } | null = null;
  private mouse = { x: 0, y: 0 };
  /** Fingers on the glass. */
  private readonly fingers = new Map<number, { x: number; y: number }>();
  /** Two fingers have been down, so what is left of this touch is no order. */
  private pinching = false;
  private readonly held = new Set<string>();
  private readonly rings: THREE.InstancedMesh;
  private readonly ghosts: THREE.InstancedMesh;
  private readonly arrows: THREE.Mesh[] = [];
  private readonly d = new THREE.Object3D();
  private nextChase = 0;
  enabled = false;
  onOrder: () => void = () => {};
  /** A S D: ring the ministry. */
  onFavor: (favor: Favor) => void = () => {};
  onPause: () => void = () => {};
  onMute: () => void = () => {};
  /** The space bar: look where somebody last called for help. */
  onHelp: () => void = () => {};

  constructor(match: Match, stage: Stage, crowd: Crowd, box: HTMLElement, signal: AbortSignal) {
    this.match = match;
    this.stage = stage;
    this.crowd = crowd;
    this.box = box;
    const half = match.fighters.length / 2;
    const mark = (g: THREE.BufferGeometry, color: number, count: number, opacity: number) => {
      const m = new THREE.InstancedMesh(g.rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }), count);
      m.frustumCulled = false;
      m.renderOrder = 1;
      m.count = 0;
      stage.scene.add(m);
      return m;
    };
    this.rings = mark(new THREE.RingGeometry(0.5, 0.66, 20), 0xffffff, half, 0.95);
    this.ghosts = mark(new THREE.CircleGeometry(0.32, 16), COAT_LIGHT[0], half * 2, 0.75);
    const shape = new THREE.Shape();
    shape.moveTo(-0.22, 0); shape.lineTo(0.22, 0); shape.lineTo(0.22, 1.2); shape.lineTo(0.6, 1.2);
    shape.lineTo(0, 2); shape.lineTo(-0.6, 1.2); shape.lineTo(-0.22, 1.2);
    for (let i = 0; i < match.squads[0].length; i++) {
      const a = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
      a.visible = false;
      stage.scene.add(a);
      this.arrows.push(a);
    }
    const canvas = stage.renderer.domElement;
    canvas.addEventListener('pointerdown', (e) => this.press(e), { signal });
    addEventListener('pointermove', (e) => this.move(e), { signal });
    addEventListener('pointerup', (e) => { if (!this.lift(e)) this.release(e); }, { signal });
    addEventListener('pointercancel', (e) => { this.lift(e); this.cancel(); }, { signal });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    // Also over the cards and buttons, but the pages before and after scroll.
    addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      stage.zoomBy(Math.exp(Math.sign(e.deltaY) * 0.13), stage.ground(e.clientX, e.clientY) ?? undefined);
    }, { passive: false, signal });
    addEventListener('keydown', (e) => this.key(e), { signal });
    addEventListener('keyup', (e) => this.held.delete(e.code), { signal });
    addEventListener('blur', () => { this.held.clear(); this.cancel(); }, { signal });
  }

  select(ids: number[], add = false): void {
    if (!add) this.selected.clear();
    for (const id of ids) this.selected.add(id);
  }

  order(kind: Kind): void {
    if (!this.enabled || this.selected.size === 0) return;
    for (const id of this.selected) this.chase.delete(id);
    this.match.command(this.side, { squads: [...this.selected], kind });
    this.onOrder();
  }

  private key(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    this.held.add(e.code);
    if (e.repeat) return;
    if (e.code === 'KeyP') this.onPause();
    if (e.code === 'KeyM') this.onMute();
    if (!this.enabled) return;
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (digit) {
      const n = Number(digit[1]) - 1;
      const all = this.match.squads[this.side].map((s) => s.id);
      if (n < all.length) this.select([n], e.shiftKey);
      else if (n === all.length) this.select(all);
    }
    const favor = ['KeyA', 'KeyS', 'KeyD'].indexOf(e.code);
    if (favor >= 0) this.onFavor(FAVORS[favor]!);
    const kind = KEYS[e.code];
    if (kind) this.order(kind);
    if (e.code === 'Escape') this.cancel();
    if (e.code === 'Space') this.onHelp();
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  }

  /** True if a finger left the glass after a pinch and there is nothing to do. */
  private lift(e: PointerEvent): boolean {
    this.fingers.delete(e.pointerId);
    const was = this.pinching;
    if (this.fingers.size === 0) this.pinching = false;
    return was;
  }

  /** Two fingers zoom and slide the view, as on any map. */
  private pinch(e: PointerEvent): void {
    const before = [...this.fingers.values()];
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const after = [...this.fingers.values()];
    const [a, b] = before;
    const [c, d] = after;
    if (!a || !b || !c || !d) return;
    const mid = { x: (c.x + d.x) / 2, y: (c.y + d.y) / 2 };
    const apart = Math.hypot(a.x - b.x, a.y - b.y) / Math.max(20, Math.hypot(c.x - d.x, c.y - d.y));
    this.stage.zoomBy(apart, this.stage.ground(mid.x, mid.y) ?? undefined);
    const k = (60 * this.stage.zoom) / innerWidth;
    this.stage.pan(-(mid.x - (a.x + b.x) / 2) * k, (mid.y - (a.y + b.y) / 2) * k * 1.3);
  }

  private press(e: PointerEvent): void {
    if (e.pointerType === 'touch') {
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.fingers.size > 1) { this.pinching = true; this.cancel(); return; }
    }
    this.mouse = { x: e.clientX, y: e.clientY };
    if (e.button === 1) e.preventDefault();
    if (this.down || (!this.enabled && e.button !== 1)) return;
    this.down = { x: e.clientX, y: e.clientY, button: e.button, spot: this.stage.ground(e.clientX, e.clientY) };
    if (e.pointerType !== 'touch') return;
    // A finger on one of our own picks that squad up. Anywhere else it does
    // what the right button does.
    const own = this.near(e.clientX, e.clientY, this.side)[0];
    this.down.button = own === undefined ? 2 : CARRY;
    if (own !== undefined && !this.selected.has(own)) this.select([own]);
  }

  private move(e: PointerEvent): void {
    if (this.pinching) { if (this.fingers.has(e.pointerId)) this.pinch(e); return; }
    const dx = e.clientX - this.mouse.x;
    const dy = e.clientY - this.mouse.y;
    this.mouse = { x: e.clientX, y: e.clientY };
    if (!this.down) return;
    if (this.down.button === 1) {
      const k = (60 * this.stage.zoom) / innerWidth;
      this.stage.pan(-dx * k, dy * k * 1.3);
    }
    if (this.down.button === 0 && this.dragged()) {
      const { x, y } = this.down;
      Object.assign(this.box.style, {
        display: 'block', left: `${Math.min(x, e.clientX)}px`, top: `${Math.min(y, e.clientY)}px`,
        width: `${Math.abs(x - e.clientX)}px`, height: `${Math.abs(y - e.clientY)}px`,
      });
    }
  }

  private dragged(): boolean {
    return !!this.down && Math.hypot(this.mouse.x - this.down.x, this.mouse.y - this.down.y) > CLICK_PIXELS;
  }

  private cancel(): void {
    this.down = null;
    this.box.style.display = 'none';
  }

  private release(e: PointerEvent): void {
    const down = this.down;
    if (!down || (e.pointerType !== 'touch' && e.button !== down.button)) return;
    this.mouse = { x: e.clientX, y: e.clientY };
    const dragged = this.dragged();
    const end = this.stage.ground(e.clientX, e.clientY);
    this.cancel();
    if (!this.enabled) return;
    if (down.button === 0) {
      const ids = dragged ? this.inBox(down.x, down.y, e.clientX, e.clientY) : this.near(e.clientX, e.clientY, this.side);
      if (ids.length || !e.shiftKey) this.select(ids, e.shiftKey);
    }
    if (down.button === CARRY) {
      if (dragged && end) this.sendTo(end, e.clientX, e.clientY);
      else this.select(this.near(down.x, down.y, this.side));
    }
    if (down.button === 2 && this.selected.size > 0) {
      const line = dragged && down.spot && end && Math.hypot(end.x - down.spot.x, end.z - down.spot.z) > LINE_METERS;
      if (line) this.formUp(down.spot!, end!);
      else if (end) this.sendTo(end, e.clientX, e.clientY);
    }
  }

  private inBox(x0: number, y0: number, x1: number, y1: number): number[] {
    const ids = new Set<number>();
    for (const f of this.match.fighters) {
      if (f.side !== this.side || f.state !== 'up') continue;
      const s = this.stage.screen(f.x, f.z, 0.8);
      if (s.x > Math.min(x0, x1) && s.x < Math.max(x0, x1) && s.y > Math.min(y0, y1) && s.y < Math.max(y0, y1)) ids.add(f.squad);
    }
    return [...ids].sort();
  }

  /** The squad of whoever stands closest to a point of the window. */
  private near(px: number, py: number, side: Side): number[] {
    let best = 46;
    let id: number | null = null;
    for (const f of this.match.fighters) {
      if (f.side !== side || f.state !== 'up') continue;
      const s = this.stage.screen(f.x, f.z, 0.8);
      const d = Math.hypot(s.x - px, s.y - py);
      if (d < best) { best = d; id = f.squad; }
    }
    return id === null ? [] : [id];
  }

  private mine(): Squad[] {
    return this.match.squads[this.side].filter((s) => this.selected.has(s.id) && s.up > 0);
  }

  private sendTo(spot: Spot, px: number, py: number): void {
    const foe = this.near(px, py, this.side === 0 ? 1 : 0)[0];
    const squads = this.mine();
    if (squads.length === 0) return;
    if (foe !== undefined) {
      for (const s of squads) {
        this.chase.set(s.id, foe);
        shoveAt(this.match, s, this.match.squads[this.side === 0 ? 1 : 0][foe]!);
      }
      this.onOrder();
      return;
    }
    for (const { s, x, z } of this.places(squads, spot)) {
      this.chase.delete(s.id);
      this.send({ squads: [s.id], kind: 'go', x, z });
    }
    this.onOrder();
  }

  /** Several squads sent to one spot keep their places relative to each other.
   *  From all over the valley they come together. */
  private places(squads: Squad[], spot: Spot): { s: Squad; x: number; z: number }[] {
    const cx = squads.reduce((a, s) => a + s.mx, 0) / squads.length;
    const cz = squads.reduce((a, s) => a + s.mz, 0) / squads.length;
    const spread = Math.max(...squads.map((s) => Math.hypot(s.mx - cx, s.mz - cz)));
    const k = this.match.supply && spread > TOGETHER ? TOGETHER / spread : 1;
    return squads.map((s) => ({ s, x: spot.x + (s.mx - cx) * k, z: spot.z + (s.mz - cz) * k }));
  }

  /** From the small map: the chosen squads walk to a place out of sight. */
  sendFar(spot: Spot): void {
    if (this.enabled) this.sendTo(spot, -999, -999);
  }

  private send(c: Command): void { this.match.command(this.side, c); }

  /** Shares a drawn line out among the chosen squads. */
  private layout(a: Spot, b: Spot): { squad: Squad; x: number; z: number; fx: number; fz: number; files: number }[] {
    const squads = this.mine();
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const ux = (b.x - a.x) / len;
    const uz = (b.z - a.z) / len;
    // They face the opponents, whichever way the line was drawn.
    let ox = 0, oz = 0, n = 0;
    for (const o of this.match.squads[this.side === 0 ? 1 : 0]) if (o.up) { ox += o.mx * o.up; oz += o.mz * o.up; n += o.up; }
    const toX = n ? ox / n - (a.x + b.x) / 2 : 1;
    const toZ = n ? oz / n - (a.z + b.z) / 2 : 0;
    let fx = uz, fz = -ux;
    if (fx * toX + fz * toZ < 0) { fx = -fx; fz = -fz; }
    squads.sort((p, q) => p.mx * ux + p.mz * uz - (q.mx * ux + q.mz * uz));
    const share = len / squads.length;
    return squads.map((squad, i) => ({
      squad, fx, fz,
      x: a.x + ux * share * (i + 0.5), z: a.z + uz * share * (i + 0.5),
      files: Math.min(squad.up, Math.max(1, Math.floor(share / BUILD[squad.arm].space + 0.25))),
    }));
  }

  private formUp(a: Spot, b: Spot): void {
    for (const p of this.layout(a, b)) {
      this.chase.delete(p.squad.id);
      this.send({ squads: [p.squad.id], kind: 'go', x: p.x, z: p.z, fx: p.fx, fz: p.fz, files: p.files });
    }
    this.onOrder();
  }

  /** Lays a flat mark on the hillside. */
  private lay(o: THREE.Object3D, x: number, z: number, turn = 0): void {
    const [gx, gz] = this.match.terrain.grade(x, z);
    o.position.set(x, this.match.terrain.height(x, z) + 0.07, -z);
    o.quaternion.setFromUnitVectors(UP, NORMAL.set(-gx, 1, gz).normalize());
    if (turn) o.quaternion.multiply(TURN.setFromAxisAngle(UP, turn));
    o.updateMatrix();
  }

  update(dt: number): void {
    const { match } = this;
    const speed = 22 * dt * this.stage.zoom;
    this.stage.pan(
      (Number(this.held.has('ArrowRight')) - Number(this.held.has('ArrowLeft'))) * speed,
      (Number(this.held.has('ArrowUp')) - Number(this.held.has('ArrowDown'))) * speed);

    if (match.time >= this.nextChase) {
      this.nextChase = match.time + CHASE_EVERY;
      for (const [id, foe] of this.chase) {
        const s = match.squads[this.side][id]!;
        const o = match.squads[this.side === 0 ? 1 : 0][foe]!;
        // Any other order from the player has already ended the chase.
        // A squad that was shoved over to the last one gathers first, or they
        // would run back into it one by one.
        if (o.up === 0 || s.up === 0) { this.chase.delete(id); continue; }
        shoveAt(match, s, o);
      }
    }

    let n = 0;
    for (const f of match.fighters) {
      if (f.side !== this.side || f.state !== 'up' || !this.selected.has(f.squad)) continue;
      const p = this.crowd.shown(f.id);
      this.lay(this.d, p.x, p.z);
      this.rings.setMatrixAt(n++, this.d.matrix);
    }
    this.rings.count = this.enabled ? n : 0;
    this.rings.instanceMatrix.needsUpdate = true;

    n = 0;
    const ghost = ({ up, arm }: Squad, x: number, z: number, fx: number, fz: number, files: number) => {
      const { space } = BUILD[arm];
      for (let i = 0; i < up; i++) {
        const row = Math.floor(i / files);
        const inRow = Math.min(files, up - row * files);
        const across = ((i % files) - (inRow - 1) / 2) * space;
        const gx = x - fx * row * space + fz * across;
        const gz = z - fz * row * space - fx * across;
        if (Math.abs(gx) > match.terrain.half || gz < 0 || gz > match.terrain.depth || n >= match.fighters.length) continue;
        this.lay(this.d, gx, gz);
        this.ghosts.setMatrixAt(n++, this.d.matrix);
      }
    };
    const drawing = this.enabled && this.down?.button === 2 && this.down.spot && this.dragged()
      ? this.stage.ground(this.mouse.x, this.mouse.y) : null;
    // Carried by a finger: show where they would go.
    if (this.enabled && this.down?.button === CARRY && this.dragged()) {
      const to = this.stage.ground(this.mouse.x, this.mouse.y);
      if (to) for (const { s, x, z } of this.places(this.mine(), to)) ghost(s, x, z, s.fx, s.fz, s.files);
    }
    const plans = drawing ? this.layout(this.down!.spot!, drawing) : [];
    this.arrows.forEach((arrow, id) => {
      const s = match.squads[this.side][id]!;
      const p = plans.find((q) => q.squad.id === id);
      arrow.visible = false;
      if (!this.enabled || !this.selected.has(id) || s.up === 0) return;
      if (p) {
        ghost(s, p.x, p.z, p.fx, p.fz, p.files);
        this.lay(arrow, p.x + p.fx * 0.9, p.z + p.fz * 0.9, Math.atan2(-p.fx, p.fz));
        arrow.visible = true;
      } else if (s.order === 'push') {
        this.lay(arrow, s.x + s.fx * 0.8, s.z + s.fz * 0.8, Math.atan2(-s.fx, s.fz));
        arrow.visible = true;
      } else if (s.target) ghost(s, s.target.x, s.target.z, s.target.fx, s.target.fz, s.files);
    });
    this.ghosts.count = n;
    this.ghosts.instanceMatrix.needsUpdate = true;
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const NORMAL = new THREE.Vector3();
const TURN = new THREE.Quaternion();
