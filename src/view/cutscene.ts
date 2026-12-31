import * as THREE from 'three';
import { CALLED, type Beat, type Scene } from '../story/script.ts';
import { Actor, type Name } from './cast.ts';
import { COAT_LIGHT, css } from './look.ts';
import { makeSet, type Set as Place, type SetName, type Shot } from './sets.ts';
import type { Sound } from './sound.ts';

const $ = (id: string) => document.getElementById(id)!;
/** Seconds a line stays: time to find it, and to read it aloud. */
const FIND = 1.1;
const PER_LETTER = 0.062;
/** Letters a second while somebody talks, and seconds between syllables. */
const TALK = 34;
const SYLLABLE = 0.115;
/** Shares of the window under the bars, as in style.css. */
const BAR = { top: 0.08, low: 0.19 };
/** Seconds after a click in which another click is the same click. */
const TWICE = 0.12;

/**
 * Plays one scene of the story, with its own stage and its own light, on the
 * canvas of the game. A click, a tap, Space or Enter goes to the next line,
 * and Skip or Escape to the end.
 */
export class Cutscene {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 220);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly sound: Sound;
  private readonly script: Scene;
  private readonly rank: number;
  private readonly places = new Map<SetName, Place>();
  private readonly actors = new Map<Name, Actor>();
  private place!: Place;
  private shot!: Shot;
  private at = -1;
  private since = 0;
  private time = 0;
  private nextSyllable = 0;
  private lastPress = -1;
  private readonly stop = new AbortController();
  private readonly done: () => void;
  private falling = -1;
  over = false;

  constructor(renderer: THREE.WebGLRenderer, sound: Sound, script: Scene, rank: number, done: () => void) {
    this.renderer = renderer;
    this.sound = sound;
    this.script = script;
    this.rank = rank;
    this.done = done;
    const sun = new THREE.DirectionalLight(0xfff1d8, 2.6);
    sun.position.set(-7, 11, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(1024);
    Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -6, near: 1, far: 40 });
    sun.shadow.normalBias = 0.03;
    this.scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x8a7c66, 1.45), sun, sun.target);
    // All of them now, or the first cut to each would stutter.
    for (const b of script.beats) if (b.set && !this.places.has(b.set)) {
      const p = makeSet(b.set);
      p.root.visible = false;
      this.places.set(b.set, p);
      this.scene.add(p.root);
    }
    const { signal } = this.stop;
    $('scene').classList.add('on');
    $('scene').addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).id !== 'skip') this.press();
    }, { signal });
    $('skip').addEventListener('click', () => this.end(), { signal });
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape') this.end();
      else if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowRight') { e.preventDefault(); if (!e.repeat) this.press(); }
    }, { signal });
    sound.music.play(script.tune);
    this.next();
  }

  private get beat(): Beat { return this.script.beats[this.at]!; }
  /** How long a beat takes when nobody presses anything. */
  private get length(): number {
    return Math.max(this.beat.for ?? 0, this.beat.say ? FIND + this.beat.say.length * PER_LETTER : 0);
  }

  private press(): void {
    if (this.time - this.lastPress < TWICE) return;
    this.lastPress = this.time;
    // The first press finishes the line, the second one goes on.
    const { say } = this.beat;
    if (say && this.since * TALK < say.length) this.since = say.length / TALK;
    else this.next();
  }

  private next(): void {
    if (this.over) return;
    this.at++;
    this.since = 0;
    this.nextSyllable = 0;
    if (this.at >= this.script.beats.length) { this.end(); return; }
    const b = this.beat;
    for (const a of this.actors.values()) a.hurry();
    if (b.set) {
      this.place = this.places.get(b.set)!;
      for (const p of this.places.values()) p.root.visible = p === this.place;
      this.scene.background = new THREE.Color(this.place.sky);
      this.scene.fog = new THREE.Fog(this.place.sky, ...this.place.fog);
      for (const a of this.actors.values()) a.root.visible = false;
      for (const [name, [x, z, yaw]] of entries(b.put)) {
        const a = this.actor(name);
        a.floor = this.place.floor;
        a.put(x, z, yaw);
        a.sitting = false;
        a.do('idle');
        a.root.visible = true;
      }
    }
    if (b.cam) this.shot = this.place.shots[b.cam] ?? this.shot;
    for (const [name, act] of entries(b.act)) this.actor(name).do(act);
    if (b.who && !b.act?.[b.who] && !this.actor(b.who).sitting) this.actor(b.who).do('idle');
    for (const [name, mood] of entries(b.mood)) this.actor(name).mood = mood;
    for (const [name, [x, z, yaw]] of entries(b.go)) this.actor(name).go(x, z, yaw);
    if (b.sound) this.sound.prop(b.sound);
    const { pebble, treaty } = this.place.props;
    if (b.prop === 'pebble-gone' && pebble) pebble.visible = false;
    if (b.prop === 'pebble-lands' && pebble) { pebble.visible = true; this.falling = 0; }
    if (b.prop === 'treaty-eaten' && treaty) treaty.visible = false;
    const line = $('line');
    line.classList.toggle('on', !!b.say);
    if (b.say && b.who) {
      const name = line.querySelector('b')!;
      name.textContent = CALLED[b.who];
      name.style.setProperty('--c', b.who.endsWith('0') ? css(COAT_LIGHT[0]) : b.who.endsWith('1') ? css(COAT_LIGHT[1]) : '#f0c33c');
    }
  }

  private actor(name: Name): Actor {
    let a = this.actors.get(name);
    if (!a) {
      a = new Actor(name, this.rank);
      this.actors.set(name, a);
      this.scene.add(a.root);
    }
    return a;
  }

  update(dt: number): void {
    if (this.over) return;
    this.time += dt;
    this.since += dt;
    const b = this.beat;
    if (b.say && b.who) {
      const shown = Math.min(b.say.length, Math.ceil(this.since * TALK));
      const talking = shown < b.say.length;
      const letter = b.say[shown - 1] ?? ' ';
      const el = $('line').querySelector('span')!;
      // The whole line is there from the start, so that no word jumps.
      const html = `${esc(b.say.slice(0, shown))}<i>${esc(b.say.slice(shown))}</i>`;
      if (el.innerHTML !== html) el.innerHTML = html;
      const a = this.actor(b.who);
      a.loud = talking && !/[ .,!?]/.test(letter) ? 0.55 + 0.45 * Math.sin(this.time * 31) : 0;
      if (talking && this.since > this.nextSyllable) {
        this.nextSyllable = this.since + SYLLABLE * (0.8 + Math.random() * 0.5);
        if (/[a-z0-9]/i.test(letter)) this.sound.mumble(b.who);
      }
    }
    for (const a of this.actors.values()) {
      if (a.name !== b.who) a.loud = 0;
      if (a.root.visible) a.update(dt, this.time);
    }
    this.moveProps(dt);
    if (this.since > this.length) this.next();
  }

  private moveProps(dt: number): void {
    const { props, floor } = this.place;
    for (const side of [0, 1]) {
      const phone = props[`phone${side}`];
      if (phone) phone.rotation.z = this.beat.prop === 'phones' ? Math.sin(this.time * 55) * 0.12 : 0;
    }
    if (props.globe) props.globe.rotation.y += dt * 0.7;
    if (this.falling >= 0 && props.pebble) {
      // It comes in from the side, bounces twice and stays exactly there.
      this.falling += dt;
      const t = Math.min(1, this.falling / 1.1);
      props.pebble.position.set((1 - t) * 0.9, floor(0, 1.7) + 0.1 + Math.abs(Math.cos(t * Math.PI * 2.5)) * (1 - t) * 1.1, 1.72);
      props.pebble.rotation.z = (1 - t) * 9;
    }
  }

  render(): void {
    if (this.over) return;
    const { camera, shot } = this;
    // Only between the two bars of the style sheet, or they would cut off hats.
    const [low, high] = [innerHeight * BAR.low, innerHeight * (1 - BAR.low - BAR.top)];
    const wide = innerWidth / high;
    camera.aspect = wide;
    // Seen from a little closer the longer it lasts, as television does.
    const near = 1 - 0.035 * Math.min(1, this.since / 6);
    const [x, y, z] = shot.from;
    const [tx, ty, tz] = shot.to;
    camera.position.set(tx + (x - tx) * near, ty + (y - ty) * near, tz + (z - tz) * near);
    // A phone held sideways shows more to the sides, a square window less.
    camera.fov = Math.min(62, (shot.fov ?? 32) * Math.max(1, Math.min(1.7, 2.1 / wide)));
    camera.updateProjectionMatrix();
    camera.lookAt(tx, ty, tz);
    this.renderer.setViewport(0, low, innerWidth, high);
    this.renderer.render(this.scene, camera);
  }

  end(): void {
    if (this.over) return;
    this.over = true;
    this.renderer.setViewport(0, 0, innerWidth, innerHeight);
    this.stop.abort();
    $('scene').classList.remove('on');
    for (const a of this.actors.values()) a.dispose();
    this.scene.traverse((o) => {
      if (o instanceof THREE.DirectionalLight) o.dispose();
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      const m = o.material as THREE.MeshLambertMaterial;
      m.map?.dispose();
      m.dispose();
    });
    this.done();
  }
}

const esc = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
/** Object.entries that remembers what the keys are. */
function entries<T>(o: Partial<Record<Name, T>> | undefined): [Name, T][] {
  return Object.entries(o ?? {}) as [Name, T][];
}

/** A small picture of somebody, for whoever talks during a match. */
export function portrait(renderer: THREE.WebGLRenderer, name: Name, rank = 0, size = 168): string {
  const scene = new THREE.Scene();
  const side = name.endsWith('1') ? 1 : 0;
  scene.background = new THREE.Color(/\d$/.test(name) ? COAT_LIGHT[side] : 0xe7dfca);
  const sun = new THREE.DirectionalLight(0xfff1d8, 2.4);
  sun.position.set(-3, 5, 6);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a8c76, 1.7), sun);
  const a = new Actor(name, rank);
  a.put(0, 0, name === 'pony' ? 0.75 : 0.25);
  a.root.rotation.y = a.yaw;
  a.update(0.3, 2.2);
  scene.add(a.root);
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
  const up = name.startsWith('general') ? 2.5 : name === 'pony' ? 1.95 : 2.2;
  cam.position.set(0, up + 0.15, name.startsWith('general') ? 6.4 : 4.6);
  cam.lookAt(name === 'pony' ? 0.45 : 0, up, 0);
  const target = new THREE.WebGLRenderTarget(size, size, { samples: 4, colorSpace: THREE.SRGBColorSpace });
  renderer.setRenderTarget(target);
  renderer.render(scene, cam);
  const px = new Uint8Array(size * size * 4);
  renderer.readRenderTargetPixels(target, 0, 0, size, size, px);
  renderer.setRenderTarget(null);
  target.dispose();
  a.dispose();
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const img = g.createImageData(size, size);
  // Read from the bottom up, painted from the top down.
  for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
  g.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}
