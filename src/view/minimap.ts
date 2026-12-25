import type { Match } from '../sim/match.ts';
import type { Supply } from '../sim/supply.ts';
import { blocked, ROADS } from '../sim/valley.ts';
import type { Call } from './alarm.ts';
import type { Controls } from './controls.ts';
import { COAT, COAT_LIGHT, css } from './look.ts';
import type { Stage } from './stage.ts';

/** Pixels for each meter in the picture behind it. */
const FINE = 3;
/** Milliseconds between two drawings. Nothing on it moves faster. */
const EVERY = 100;

/**
 * The whole valley on a stamp. Press it to look there; press it with the
 * right button to send the chosen squads there.
 */
export class Minimap {
  private readonly match: Match;
  private readonly supply: Supply;
  private readonly canvas: HTMLCanvasElement;
  private readonly back = document.createElement('canvas');
  private next = 0;

  constructor(match: Match, supply: Supply, stage: Stage, controls: Controls, canvas: HTMLCanvasElement, signal: AbortSignal) {
    this.match = match;
    this.supply = supply;
    this.canvas = canvas;
    const { half, depth } = match.terrain;
    canvas.width = this.back.width = half * 2 * FINE;
    canvas.height = this.back.height = depth * FINE;
    this.drawBack();
    const spot = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const inside = (v: number) => Math.min(1, Math.max(0, v));
      return { x: (inside((e.clientX - r.left) / r.width) * 2 - 1) * half, z: (1 - inside((e.clientY - r.top) / r.height)) * depth };
    };
    let held = false;
    const look = (e: PointerEvent) => { const p = spot(e); stage.goTo(p.x, p.z); };
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), { signal });
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (e.button === 2) { controls.sendFar(spot(e)); return; }
      if (e.button !== 0) return;
      held = true;
      canvas.setPointerCapture(e.pointerId);
      look(e);
    }, { signal });
    canvas.addEventListener('pointermove', (e) => { if (held) look(e); }, { signal });
    for (const end of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(end, () => { held = false; }, { signal });
  }

  private at(x: number, z: number): [number, number] {
    return [(x + this.match.terrain.half) * FINE, (this.match.terrain.depth - z) * FINE];
  }

  private drawBack(): void {
    const { half, depth } = this.match.terrain;
    const g = this.back.getContext('2d')!;
    g.fillStyle = '#6d675f';
    for (let z = 0; z < depth; z++) for (let x = -half; x < half; x++) if (blocked(x + 0.5, z + 0.5)) g.fillRect((x + half) * FINE, (depth - z - 1) * FINE, FINE, FINE);
    g.strokeStyle = '#fff6dc';
    g.lineWidth = 5;
    g.lineJoin = 'round';
    for (const r of ROADS) {
      g.beginPath();
      for (const p of r.points) g.lineTo(...this.at(p.x, p.z));
      g.stroke();
    }
  }

  update(stage: Stage, selected: ReadonlySet<number>, calls: readonly Call[]): void {
    const now = performance.now();
    if (now < this.next) return;
    this.next = now + EVERY;
    const { match, canvas } = this;
    const { half, depth } = match.terrain;
    const g = canvas.getContext('2d')!;
    g.fillStyle = css(COAT_LIGHT[1]);
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = css(COAT_LIGHT[0]);
    g.beginPath();
    g.moveTo(0, canvas.height);
    const line = () => { for (let z = 0; z <= depth; z++) g.lineTo(...this.at(match.border[z]!, z)); };
    line();
    g.lineTo(0, 0);
    g.fill();
    g.drawImage(this.back, 0, 0);
    g.beginPath();
    line();
    g.strokeStyle = '#b8341b';
    g.lineWidth = 4;
    g.stroke();

    g.lineWidth = 3;
    g.strokeStyle = '#26231f';
    for (const h of this.supply.huts) {
      const [x, y] = this.at(h.site.x, h.site.z);
      // Shape says whose it is, a dry one is hollow.
      g.fillStyle = h.owner === null ? '#f5f0e3' : h.tea > 0 ? css(COAT[h.owner]) : '#f5f0e3';
      const r = h.owner === null ? 5 : 10;
      g.beginPath();
      if (h.owner === 1) g.rect(x - r, y - r, r * 2, r * 2); else g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    for (const p of this.supply.porters) {
      if (p.state === 'camp') continue;
      const [x, y] = this.at(p.x, p.z);
      g.fillStyle = '#26231f';
      g.fillRect(x - 3, y - 3, 6, 6);
    }
    g.font = 'bold 21px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const side of [1, 0] as const) {
      for (const s of match.squads[side]) {
        if (s.up === 0) continue;
        const [x, y] = this.at(s.mx, s.mz);
        const on = side === 0 && selected.has(s.id);
        g.fillStyle = on ? '#fff' : css(COAT[side]);
        g.beginPath();
        if (side === 1) g.rect(x - 10, y - 10, 20, 20); else g.arc(x, y, 13, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = on ? '#26231f' : '#fff';
        g.stroke();
        if (side === 0) { g.fillStyle = on ? '#26231f' : '#fff'; g.fillText(String(s.id + 1), x, y + 1); }
      }
    }
    for (const c of calls) {
      // Rings that close in on the place.
      const left = (c.until - match.time) % 1;
      g.strokeStyle = '#b8341b';
      g.lineWidth = 7;
      g.beginPath();
      g.arc(...this.at(c.x, c.z), 16 + 34 * left, 0, Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = '#fff';
    g.lineWidth = 4;
    g.beginPath();
    for (const p of stage.corners()) g.lineTo(...this.at(Math.max(-half - 9, Math.min(half + 9, p.x)), p.z));
    g.closePath();
    g.stroke();
  }
}
