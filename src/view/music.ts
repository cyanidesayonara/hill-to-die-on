/**
 * One tune, made on the spot. Both countries have it as their anthem: one
 * plays it as a waltz, the other as a march, and each says the other stole it.
 */
export type Tune = 'waltz' | 'march' | 'quiet' | 'news' | 'battle';

/** Semitones above C4, 99 is a rest. Eight bars, the same notes in both. */
const MARCH: readonly [number, number][] = [
  [7, 1], [7, 0.5], [7, 0.5], [12, 1], [12, 1], [16, 1.5], [14, 0.5], [12, 2],
  [9, 1], [12, 1], [17, 1], [12, 1], [16, 3], [99, 1],
  [14, 1], [14, 0.5], [14, 0.5], [16, 1], [14, 1], [17, 1.5], [14, 0.5], [11, 2],
  [12, 1], [16, 1], [14, 1], [11, 1], [12, 3], [99, 1],
];
const WALTZ: readonly [number, number][] = [
  [7, 1], [7, 0.5], [7, 0.5], [12, 1], [12, 1], [16, 1.5], [14, 0.5],
  [12, 1], [9, 1], [12, 1], [17, 1], [12, 1], [16, 1],
  [14, 1], [14, 0.5], [14, 0.5], [16, 1], [14, 1], [17, 1.5], [14, 0.5],
  [11, 1], [12, 1], [16, 1], [14, 0.5], [11, 0.5], [12, 2],
];
/** One chord a bar, as the note at the bottom of it. */
const CHORDS: Record<'march' | 'waltz', readonly number[]> = { march: [0, 0, 5, 0, 7, 7, 0, 0], waltz: [0, 0, 5, 5, 7, 7, 0, 0] };
/** Seconds of music written ahead, so that a slow frame leaves no hole. */
const AHEAD = 0.35;

interface Note { at: number; pitch: number; long: number; kind: 'lead' | 'bass' | 'chord' | 'drum' | 'tick' }

function score(tune: Tune): { notes: Note[]; beats: number; speed: number } {
  const notes: Note[] = [];
  const lead = (line: readonly [number, number][], up = 0, every = 1) => {
    let at = 0;
    for (const [pitch, long] of line) {
      if (pitch !== 99) notes.push({ at, pitch: pitch + up, long: long * 0.9 * every, kind: 'lead' });
      at += long;
    }
    return at;
  };
  if (tune === 'march' || tune === 'waltz') {
    const bar = tune === 'march' ? 4 : 3;
    lead(tune === 'march' ? MARCH : WALTZ);
    CHORDS[tune].forEach((c, i) => {
      for (let b = 0; b < bar; b++) {
        const at = i * bar + b;
        // Oom-pah for the one, oom-pah-pah for the other.
        if (tune === 'march' ? b % 2 === 0 : b === 0) notes.push({ at, pitch: c - 24 + (b === 2 ? 7 : 0), long: 0.7, kind: 'bass' });
        else for (const up of [0, 4, 7]) notes.push({ at, pitch: c - 12 + up, long: 0.35, kind: 'chord' });
        if (tune === 'march') notes.push({ at, pitch: 0, long: 0.1, kind: b % 2 ? 'tick' : 'drum' }, { at: at + 0.5, pitch: 0, long: 0.05, kind: 'tick' });
      }
    });
    return { notes, beats: bar * 8, speed: tune === 'march' ? 1.95 : 2.5 };
  }
  if (tune === 'news') {
    // Urgent, and going nowhere.
    for (let b = 0; b < 16; b += 0.5) notes.push({ at: b, pitch: [0, 0, 3, 5][Math.floor(b / 4)]! - 12 + (b % 1 ? 12 : 0), long: 0.3, kind: 'bass' });
    for (let b = 0; b < 16; b++) notes.push({ at: b, pitch: 0, long: 0.05, kind: 'tick' });
    return { notes, beats: 16, speed: 2.6 };
  }
  if (tune === 'quiet') {
    WALTZ.slice(0, 7).reduce((at, [pitch, long]) => { notes.push({ at: at * 2, pitch, long: long * 1.7, kind: 'lead' }); return at + long; }, 0);
    for (const b of [0, 3, 6, 9]) for (const up of [0, 7]) notes.push({ at: b, pitch: (b < 6 ? 0 : 5) - 12 + up, long: 2.6, kind: 'chord' });
    return { notes, beats: 16, speed: 1.9 };
  }
  // The battle is mostly drums, so that knocks and whistles can be heard.
  for (let b = 0; b < 32; b++) {
    if (b % 4 === 0 || b % 8 === 6) notes.push({ at: b, pitch: 0, long: 0.1, kind: 'drum' });
    if (b % 2) notes.push({ at: b, pitch: 0, long: 0.05, kind: 'tick' });
    if (b % 4 !== 3) notes.push({ at: b, pitch: [0, 0, 5, 7][Math.floor(b / 8)]! - 24 + (b % 4 === 2 ? 7 : 0), long: 0.5, kind: 'bass' });
  }
  MARCH.slice(0, 8).reduce((at, [pitch, long]) => { if (pitch !== 99) notes.push({ at: at + 16, pitch: pitch - 12, long: long * 0.8, kind: 'lead' }); return at + long; }, 0);
  return { notes, beats: 32, speed: 2.1 };
}

export class Music {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private tune: Tune | null = null;
  private notes: Note[] = [];
  private beats = 1;
  private speed = 1;
  private from = 0;
  private next = 0;
  private turn = 0;
  /** A tune that plays once, over the other one. */
  private guest: { back: Tune; until: number } | null = null;
  on = true;

  connect(ctx: AudioContext, to: AudioNode, noise: AudioBuffer): void {
    if (this.ctx) return;
    this.ctx = ctx;
    this.noise = noise;
    this.out = ctx.createGain();
    this.out.gain.value = this.on ? 0.55 : 0;
    this.out.connect(to);
  }

  turnOn(on: boolean): void {
    this.on = on;
    this.out?.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx!.currentTime, 0.1);
  }

  play(tune: Tune | null): void {
    this.guest = null;
    if (tune !== this.tune) this.change(tune);
  }

  /** A band marches through, and then it is as before. */
  visit(tune: Tune, seconds: number): void {
    if (!this.ctx || !this.tune) return;
    this.guest = { back: this.guest?.back ?? this.tune, until: this.ctx.currentTime + seconds };
    this.change(tune);
  }

  private change(tune: Tune | null): void {
    this.tune = tune;
    this.next = 0;
    this.turn = 0;
    if (!tune) return;
    const s = score(tune);
    this.notes = s.notes.sort((a, b) => a.at - b.at);
    this.beats = s.beats;
    this.speed = s.speed;
    this.from = this.ctx ? this.ctx.currentTime + 0.1 : 0;
  }

  /** Writes the next moment of music. */
  update(): void {
    const { ctx } = this;
    if (!ctx || !this.tune || ctx.state !== 'running') return;
    if (this.guest && ctx.currentTime > this.guest.until) { const { back } = this.guest; this.guest = null; this.change(back); }
    const now = ctx.currentTime;
    // After a pause there is no point in catching up.
    if (this.from === 0 || now - this.time() > 1) { this.from = now + 0.05; this.next = 0; this.turn = 0; }
    while (this.time() < now + AHEAD) {
      const n = this.notes[this.next]!;
      if (this.on) this.sing(n, Math.max(now, this.time()));
      if (++this.next >= this.notes.length) { this.next = 0; this.turn++; }
    }
  }

  private time(): number { return this.from + (this.turn * this.beats + this.notes[this.next]!.at) / this.speed; }

  private sing(n: Note, t: number): void {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    const long = n.long / this.speed;
    if (n.kind === 'drum' || n.kind === 'tick') {
      const s = ctx.createBufferSource();
      s.buffer = this.noise;
      const f = ctx.createBiquadFilter();
      f.type = n.kind === 'drum' ? 'lowpass' : 'highpass';
      f.frequency.value = n.kind === 'drum' ? 170 : 5200;
      const l = n.kind === 'drum' ? 0.16 : 0.045;
      g.gain.setValueAtTime(n.kind === 'drum' ? 0.5 : 0.05, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + l);
      s.connect(f).connect(g).connect(this.out!);
      s.start(t, 0.1, l);
      return;
    }
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    // Brass for the tune, a tuba below it, an accordion in between.
    const [type, bright, loud] = n.kind === 'lead' ? ['square', 1500, 0.075] as const : n.kind === 'bass' ? ['triangle', 700, 0.24] as const : ['sawtooth', 900, 0.026] as const;
    o.type = type;
    f.frequency.setValueAtTime(bright * 0.5, t);
    f.frequency.linearRampToValueAtTime(bright, t + 0.05);
    o.frequency.value = 261.63 * 2 ** (n.pitch / 12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(loud, t + 0.025);
    g.gain.setValueAtTime(loud * 0.8, t + Math.max(0.03, long * 0.7));
    g.gain.exponentialRampToValueAtTime(0.0001, t + long + 0.05);
    o.connect(f).connect(g).connect(this.out!);
    o.start(t);
    o.stop(t + long + 0.1);
  }
}
