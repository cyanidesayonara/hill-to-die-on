import type { Match } from '../sim/match.ts';

/** A few effects, made on the spot. No files and no music. */
export class Sound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private lastHeave = 0;
  private lastFall = 0;
  private lastSlide = 0;
  private lastBlow = 0;
  muted = false;

  /** Browsers only allow sound after a click. */
  start(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    const ctx = new AudioContext();
    this.ctx = ctx;
    const limit = ctx.createDynamicsCompressor();
    this.out = ctx.createGain();
    this.out.gain.value = this.muted ? 0 : 0.5;
    this.out.connect(limit).connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  mute(on: boolean): void {
    this.muted = on;
    if (this.out) this.out.gain.value = on ? 0 : 0.5;
  }

  private tone(type: OscillatorType, from: number, to: number, length: number, volume: number, delay = 0): void {
    const { ctx, out } = this;
    if (!ctx || !out) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + length);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + length + 0.05);
  }

  private hiss(freq: number, length: number, volume: number): void {
    const { ctx, out } = this;
    if (!ctx || !out) return;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 0.5, length);
  }

  whistle(): void {
    for (const d of [0, 0.22]) this.tone('square', 2350, 2300, d ? 0.5 : 0.14, 0.07, d);
  }

  /** A bell for somebody in trouble out of sight. */
  bell(): void {
    for (const d of [0, 0.18]) {
      this.tone('sine', 1040, 1030, 0.5, 0.16, d);
      this.tone('sine', 2490, 2480, 0.25, 0.05, d);
    }
  }

  click(): void { this.tone('triangle', 420, 300, 0.07, 0.12); }

  update(match: Match): void {
    const t = this.ctx?.currentTime;
    if (t === undefined || this.muted) return;
    for (const e of match.events) {
      if (e.kind === 'end') this.whistle();
      if (e.kind === 'lob') {
        // The beam creaks, the rope goes slack.
        this.tone('sawtooth', 140, 70, 0.22, 0.07);
        this.hiss(900, 0.45, 0.16);
      }
      // Three knocks for a hut, up or down.
      if (e.kind === 'hut') for (const d of [0, 0.16, 0.32]) this.tone('triangle', e.up ? 330 : 210, e.up ? 240 : 120, 0.1, 0.22, d);
      if (e.kind === 'crash') {
        this.tone('sine', 95, 38, 0.4, 0.6);
        this.hiss(320, 0.5, 0.4);
      }
      if (e.kind === 'throw' && t - this.lastBlow > 0.08) { this.lastBlow = t; this.hiss(1900, 0.12, 0.08); }
      if (e.kind === 'blow' && t - this.lastBlow > 0.07) {
        // Hollow for a pole, deep for a mallet, dull for a shield in the way.
        this.lastBlow = t;
        const f = e.arm === 'mallet' ? 190 : e.arm === 'pole' ? 620 : 900;
        this.tone(e.blocked ? 'sine' : 'triangle', f * (0.9 + Math.random() * 0.2) * (e.blocked ? 0.6 : 1), f * 0.45, e.arm === 'mallet' ? 0.2 : 0.09, e.arm === 'mallet' ? 0.35 : 0.16);
      }
      if ((e.kind === 'topple' || e.kind === 'faceplant') && t - this.lastFall > 0.12) {
        this.lastFall = t;
        this.tone('sine', 150, 50, 0.22, 0.5);
        this.hiss(500, 0.2, 0.25);
        if (e.kind === 'topple' && t - this.lastSlide > 1.6) {
          // Down the hill he goes.
          this.lastSlide = t;
          this.tone('sine', 1150, 260, 1.15, 0.13, 0.1);
        }
      }
    }
    // One grunt per heave from whoever is shoving.
    if (t - this.lastHeave < 0.3) return;
    for (const side of [0, 1] as const) {
      for (const s of match.squads[side]) {
        if (s.order === 'push' && s.contact && match.heave(side, s.id) > 1.55) {
          this.lastHeave = t;
          const pitch = 95 + s.id * 13 + side * 6;
          this.tone('sawtooth', pitch * 1.25, pitch * 0.8, 0.26, 0.09);
          this.hiss(700 + s.id * 90, 0.24, 0.12);
          return;
        }
      }
    }
  }
}
