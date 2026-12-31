import type { InstancedMesh } from 'three';
import { Match } from './sim/match.ts';
import { campaign } from './sim/campaign.ts';
import { generals } from './sim/generals.ts';
import { plan, viewer, type Player } from './sim/players.ts';
import { STEP } from './sim/tuning.ts';
import { CHAPTERS, sparring, Teacher } from './story/chapters.ts';
import { CALLED, RANKS, SCENES } from './story/script.ts';
import { Alarm } from './view/alarm.ts';
import type { Name } from './view/cast.ts';
import { Controls } from './view/controls.ts';
import { Crowd } from './view/crowd.ts';
import { Cutscene, portrait } from './view/cutscene.ts';
import { Extras } from './view/extras.ts';
import { Ground } from './view/ground.ts';
import { hideCard, Hud, showEnd, showIntro, type MapName, type Next } from './view/hud.ts';
import { COUNTRY } from './view/look.ts';
import { remember, remembered } from './view/memory.ts';
import { Coach, onOff, showMenu, showTitle } from './view/menu.ts';
import { Minimap } from './view/minimap.ts';
import { News } from './view/news.ts';
import { OnAir } from './view/onair.ts';
import { Quality } from './view/quality.ts';
import { Sound } from './view/sound.ts';
import { Stage, TOUCH } from './view/stage.ts';
import { Village } from './view/village.ts';

/**
 * Settings for tests, given in the address. With any of them the story is left
 * out and the page starts at a free match.
 * ?seed=7   play a known match
 * ?watch    a script plays the left side
 * ?size=30  more fighters in a squad
 * ?general=3  start against the third general
 * ?map=valley  start on another map: hill, lake or valley
 */
const ask = new URLSearchParams(location.search);
const watch = ask.has('watch');
const size = Number(ask.get('size')) || undefined;
let seed = Number(ask.get('seed')) || (Date.now() % 1_000_000) + 1;
const straight = ['seed', 'watch', 'size', 'general', 'map'].some((k) => ask.has(k));

/** Frames longer than this are a hidden tab, not a slow computer. */
const LONGEST_FRAME = 0.1;

const canvas = document.getElementById('view') as HTMLCanvasElement;
const mapCanvas = document.getElementById('map') as HTMLCanvasElement;
const sound = new Sound();
let stage: Stage | null = null;

type Phase = 'intro' | 'playing' | 'ended';
interface Game {
  match: Match; crowd: Crowd; ground: Ground; extras: Extras; controls: Controls; hud: Hud; news: News; alarm: Alarm; air: OnAir;
  village: Village | null; minimap: Minimap | null; teacher: Teacher | null;
  left: Player | null; right: Player; phase: Phase; owed: number; endAt: number; stop: AbortController;
}
let game: Game;
let paused = false;
const memory = remembered();
/** The chapter being played, or null in a free match. */
let chapter: number | null = null;
/** The scene that is running. The match waits behind it. */
let scene: Cutscene | null = null;
/** Which general the other side has sent. Beat him and the next one comes,
 *  lose to him twice and the one before is back. */
const wanted = ask.get('map');
let map: MapName = wanted === 'valley' || wanted === 'lake' ? wanted : 'hill';
if (ask.has('general')) memory.generals[map] = Number(ask.get('general')) - 1;
let general = known(map);
let losses = 0;
let time = 0;
sound.mute(!memory.sound);
sound.music.turnOn(memory.music);

/** The general who is waiting there. Whatever was stored, he exists. */
function known(on: MapName): number {
  return Math.min(generals(on).length - 1, Math.max(0, Math.round(memory.generals[on]) || 0));
}

function send(n: number): void {
  general = n;
  memory.generals[map] = n;
  remember(memory);
}

function build(): Game {
  const part = chapter === null ? null : CHAPTERS[chapter]!;
  const match = new Match(part
    ? { seed, terrain: part.terrain, seconds: part.seconds, squads: part.arms.length, arms: [part.arms, part.arms], television: part.television }
    : { seed, squadSize: size, terrain: map });
  if (!stage) stage = new Stage(canvas, match.terrain);
  stage.show(match.terrain, part?.light ?? (match.terrain.ice ? 'cold' : 'day'));
  // A new match starts on a clean hill. Lights stay, everything else goes.
  for (const o of [...stage.scene.children]) {
    if ('isLight' in o || o === stage.scene.children.find((c) => c.type === 'Object3D')) continue;
    stage.scene.remove(o);
    o.traverse((c) => {
      if ('isInstancedMesh' in c) (c as InstancedMesh).dispose();
      const m = c as { geometry?: { dispose(): void }; material?: { map?: { dispose(): void } | null; dispose(): void } };
      m.geometry?.dispose();
      m.material?.map?.dispose();
      m.material?.dispose();
    });
  }
  const stop = new AbortController();
  const crowd = new Crowd(stage.scene, match);
  const ground = new Ground(stage.scene, match);
  const extras = new Extras(stage.scene, match);
  const air = new OnAir(stage.scene, match);
  const controls = new Controls(match, stage, crowd, document.getElementById('box')!, stop.signal);
  const hud = new Hud(match, controls, stage);
  const { supply } = match;
  const village = supply && new Village(stage.scene, match, supply);
  const minimap = supply && new Minimap(match, supply, stage, controls, mapCanvas, stop.signal);
  const view = stage;
  const alarm = new Alarm(match, (x, z) => view.sees(x, z));
  controls.onOrder = () => {
    sound.click();
    if (paused) match.hear();
  };
  controls.onFavor = (favor) => {
    if (!match.show?.can(0, favor)) return;
    match.command(0, { squads: [], kind: 'favor', favor });
    sound.click();
    if (paused) match.hear();
  };
  controls.onPause = () => { if (game.phase === 'playing') paused = !paused; };
  controls.onHelp = () => { if (alarm.last) view.goTo(alarm.last.x, alarm.last.z - 3); };
  controls.onMute = () => hush('sound');
  const teacher = part && new Teacher(part);
  const foe = teacher && part!.lesson ? sparring(() => teacher.foe) : part ? part.general() : generals(map)[general]!();
  return {
    village, minimap, match, crowd, ground, extras, controls, hud, alarm, air, teacher, news: new News(match),
    left: watch ? viewer(supply ? campaign() : plan()) : null, right: foe,
    phase: 'intro', owed: 0, endAt: 0, stop,
  };
}

/** Turns the music or the sounds on or off, for good. */
function hush(what: 'music' | 'sound'): void {
  memory[what] = !memory[what];
  if (what === 'music') sound.music.turnOn(memory.music); else sound.mute(!memory.sound);
  remember(memory);
  labels();
}

function labels(): void {
  for (const what of ['music', 'sound'] as const) document.querySelector(`#pause [data-do=${what}]`)!.textContent = onOff(what === 'music' ? 'Music' : 'Sound', memory[what]);
}

function begin(): void {
  hideCard();
  sound.start();
  sound.whistle();
  sound.music.play('battle');
  paused = false;
  game.phase = 'playing';
  game.controls.enabled = true;
  // The first lesson is how to choose a squad.
  game.controls.select(game.teacher?.lessons[0]?.orders ? [] : game.match.squads[0].map((s) => s.id));
  if (chapter !== null) showTitle(`Chapter ${chapter + 1}`, CHAPTERS[chapter]!.title);
}

/** Any page that is up, any scene that runs and any match go away. */
function clear(): void {
  hideCard();
  document.getElementById('title')!.classList.remove('on');
  coach.say('', '', null);
  if (scene) { const s = scene; scene = null; s.end(); }
  game.stop.abort();
}

function play(n: number, then: () => void): void {
  hideCard();
  sound.start();
  const s: Cutscene = new Cutscene(stage!.renderer, sound, SCENES[n]!, n, () => {
    // Left through the menu, it has nothing to go on with.
    if (scene !== s) return;
    scene = null;
    then();
  });
  scene = s;
}

/** A chapter: the scene, then the match. */
function story(n: number, told = false): void {
  clear();
  chapter = n;
  seed = (seed * 31 + 17) % 1_000_003;
  game = build();
  if (told) begin(); else play(n, begin);
}

/** The end of the story leads back to where it began, like the border. */
function finale(): void {
  clear();
  chapter = null;
  game = build();
  play(SCENES.length - 1, menu);
}

function menu(): void {
  clear();
  chapter = null;
  paused = false;
  game = build();
  sound.music.play('waltz');
  labels();
  showMenu({
    memory, faces: faces(), chapter: (n) => story(n), free: () => { clear(); game = build(); intro(); },
    music: () => { sound.start(); hush('music'); }, sound: () => { sound.start(); hush('sound'); },
    hearing: () => memory,
  });
}

let drawn: Record<Name, string> | null = null;
/** Everybody's picture, taken once. */
function faces(): Record<Name, string> {
  const { renderer } = stage!;
  return drawn ??= Object.fromEntries((Object.keys(CALLED) as Name[]).map((n) => [n, portrait(renderer, n, 2)])) as Record<Name, string>;
}

/** What the page after a chapter says. Losing is no reason to stop: a
 *  ministry can report a victory about anything. */
function afterChapter(n: number): Next {
  const won = game.match.winner === 0;
  const last = n === CHAPTERS.length - 1;
  const on = () => {
    memory.chapter = Math.max(memory.chapter, n + 1);
    remember(memory);
    if (last) finale(); else story(n + 1);
  };
  if (won) {
    if (!memory.won.includes(n)) memory.won.push(n);
    memory.chapter = Math.max(memory.chapter, n + 1);
    remember(memory);
    return {
      say: last ? 'The ministry has run out of generals to replace. There is nothing left but peace.' : `The pony has been promoted. It is now ${RANKS[n + 1]}.`,
      go: [last ? 'On to the peace' : `Go on: ${n + 2}. ${CHAPTERS[n + 1]!.title}`, on], back: ['Play it again', () => story(n, true)], menu,
    };
  }
  return {
    say: game.match.winner === null ? 'Nobody moved it far enough to notice. The ministry can still call that a victory.' : 'The ministry has not looked at the map yet. There is time to report a victory.',
    go: ['Try again', () => story(n, true)], back: ['Report a victory and go on', on], menu,
  };
}

/** What each general is known for. */
const KNOWN_FOR: Record<MapName, string[]> = {
  lake: ['who knows one order', 'who has skated before', 'who watches a lot of television', 'who wrote the manual, and has the ice in it'],
  hill: ['who knows one order', 'who has read half the manual', 'who has read the whole manual and never looks up from it', 'who wrote the manual'],
  valley: ['who knows one order', 'who owns a hammer', 'who takes milk in his tea and will not go without it'],
};

function replaceGeneral(): string {
  const them = COUNTRY[1];
  const won = game.match.winner === 0;
  losses = won ? 0 : losses + 1;
  const count = generals(map).length;
  if (won && general < count - 1) {
    send(general + 1);
    return `${them} has replaced its general with one ${KNOWN_FOR[map][general]}. General ${general + 1} of ${count}.`;
  }
  if (won) return `${them} has no better general. This one has asked for a bigger chair.`;
  if (losses >= 2 && general > 0) {
    send(general - 1);
    losses = 0;
    return `The ${them} general has been promoted to a desk. The one before him is back.`;
  }
  return general === 0 ? `The ${them} general is staying. He knows one order, and it is "charge". His riders are for the parade.`
    : `The ${them} general is staying. He says it was the chair.`;
}

/** A new match with new dice. */
function renew(): void {
  game.stop.abort();
  seed = (seed * 31 + 17) % 1_000_003;
  game = build();
}

function again(): void {
  renew();
  begin();
}

const coach = new Coach();
let coached = -1;
/** Seconds the porter explains what sulking is, once a chapter. */
let mourning = 0;

/** What the porter has to say right now. */
function teach(): void {
  const { teacher, air, hud } = game;
  if (stage) stage.lower = !!teacher?.lesson && game.phase === 'playing';
  for (const el of document.querySelectorAll('.mark')) if (!teacher?.lesson?.mark || !el.matches(teacher.lesson.mark)) el.classList.remove('mark');
  if (!teacher || game.phase !== 'playing') { if (coached !== -1) { coached = -1; coach.say('', '', null); } air.point = null; hud.know(ALL_ORDERS); return; }
  hud.know(teacher.known);
  const l = teacher.lesson;
  air.point = l?.spot ?? null;
  if (l?.mark) document.querySelector(l.mark)?.classList.add('mark');
  if (mourning > 0) { coach.say(faces().porter, CALLED.porter, 'Everybody falls down sooner or later. They sulk for a bit, and then they walk back on their own.'); coached = -2; return; }
  if (coached === teacher.at) return;
  coached = teacher.at;
  coach.say(faces().porter, CALLED.porter, l ? (typeof l.say === 'string' ? l.say : l.say[TOUCH ? 'touch' : 'mouse']) : null, l?.waits ? 'Nobody moves until you have.' : '');
}
const ALL_ORDERS = ['push', 'hold', 'brace', 'fallback'] as const;

function step(): void {
  const { match, crowd, extras, teacher, controls } = game;
  game.left?.(match, 0);
  // While somebody is learning, the others and the clock stand still.
  if (teacher?.waits) match.seconds += STEP; else game.right(match, 1);
  crowd.remember();
  match.step();
  crowd.react();
  extras.react();
  sound.update(match);
  if (game.alarm.update()) sound.bell();
  const line = game.news.update();
  if (line) game.hud.news(line);
  if (teacher) {
    mourning = Math.max(0, mourning - STEP);
    if (teacher.step(match, controls.selected, controls.chase, STEP)) sound.click();
    if (chapter === 0 && match.squads[0][0]!.up === 0 && match.events.some((e) => e.kind === 'sulk' && e.side === 0)) mourning = 6;
  }
  if (match.over) { game.phase = 'ended'; game.endAt = time + 1.6; game.controls.enabled = false; }
}

/** gap: seconds for the player, who can look around in a pause. dt: for all else. */
function draw(dt: number, gap = dt): void {
  time += dt;
  game.controls.update(gap);
  stage!.update(gap);
  game.crowd.update(dt, time, game.phase === 'playing' ? game.owed / STEP : 1);
  game.ground.update(dt, time);
  game.extras.update(dt, time);
  game.air.update(dt, time);
  game.village?.update(dt, time);
  teach();
  mapCanvas.classList.toggle('on', game.phase === 'playing' && game.minimap !== null);
  if (game.phase === 'playing') game.minimap?.update(stage!, game.controls.selected, game.alarm.calls);
  game.hud.update(stage!, game.phase === 'playing', game.alarm.calls, paused);
  if (game.endAt && time > game.endAt) { game.endAt = 0; sound.music.play('waltz'); showEnd(game.match, chapter === null ? { say: replaceGeneral(), go: ['Another go', again], back: ['Choose a map', () => { renew(); intro(); }], menu } : afterChapter(chapter)); }
  stage!.renderer.render(stage!.scene, stage!.camera);
}

const quality = new Quality();
const frames: number[] = [];
const work: number[] = [];
const perf = document.getElementById('perf')!;
addEventListener('keydown', (e) => {
  if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey) perf.style.display = perf.style.display === 'block' ? 'none' : 'block';
});

// Nobody loses a hill because the phone rang.
document.addEventListener('visibilitychange', () => { if (document.hidden && game.phase === 'playing') paused = true; });

let last = performance.now();
let manual = false;
function frame(now: number): void {
  if (manual) return;
  requestAnimationFrame(frame);
  const gap = (now - last) / 1000;
  last = now;
  const real = Math.min(LONGEST_FRAME, gap);
  sound.music.update();
  if (scene) { scene.update(real); scene?.render(); return; }
  const dt = paused ? 0 : real;
  const t0 = performance.now();
  if (game.phase === 'playing') {
    game.owed += dt;
    while (game.owed >= STEP && game.phase === 'playing') { game.owed -= STEP; step(); }
  }
  draw(dt, real);
  work.push(performance.now() - t0);
  frames.push(gap * 1000);
  if (game.phase === 'playing' && quality.frame(gap * 1000)) stage!.spare(quality.level);
  if (frames.length > 240) { frames.shift(); work.shift(); }
  if (perf.style.display === 'block' && Math.floor(now / 500) !== Math.floor((now - gap * 1000) / 500)) {
    const f = [...frames].sort((a, b) => a - b);
    const mean = f.reduce((a, b) => a + b, 0) / f.length;
    perf.textContent = `${(1000 / mean).toFixed(0)} frames a second\nslowest 5%: ${f[Math.floor(f.length * 0.95)]!.toFixed(1)} ms\nour work: ${(work.reduce((a, b) => a + b, 0) / work.length).toFixed(1)} ms\npicture level ${quality.level}\nseed ${seed}`;
  }
}

/** The first page. */
function intro(): void {
  showIntro(TOUCH, map, (to) => {
    if (to === map) return;
    map = to;
    general = known(map);
    losses = 0;
    game.stop.abort();
    game = build();
    intro();
  }, begin, menu, general === 0 ? null : {
    line: `${COUNTRY[1]} has sent general ${general + 1} of ${generals(map).length}, ${KNOWN_FOR[map][general]}.`,
    reset: () => {
      send(0);
      losses = 0;
      game.stop.abort();
      game = build();
      intro();
    },
  });
}

for (const b of document.querySelectorAll<HTMLButtonElement>('#pause button')) {
  b.addEventListener('click', () => { b.blur(); if (b.dataset.do === 'menu') menu(); else hush(b.dataset.do as 'music' | 'sound'); });
}
labels();
game = build();
if (straight) intro(); else menu();
requestAnimationFrame(frame);

/** For the picture and timing tools: take the clock and move it by hand. */
Object.assign(window, {
  hill: {
    get game() { return game; },
    get stage() { return stage; },
    get scene() { return scene; },
    get chapter() { return chapter; },
    begin, story, menu, finale,
    /** Runs a scene by hand and draws the last frame of it. */
    show(seconds: number): void { for (let i = 0; i < seconds * 30 && scene; i++) scene.update(1 / 30); scene?.render(); },
    takeClock(): void { manual = true; },
    run(seconds: number): void {
      for (let i = 0; i < Math.round(seconds / STEP) && game.phase === 'playing'; i++) {
        step();
        // Poses ease from frame to frame, so they need every one of them.
        if (i % 2 === 1) { time += STEP * 2; game.crowd.update(STEP * 2, time, 1); game.ground.update(STEP * 2, time); game.extras.update(STEP * 2, time); game.air.update(STEP * 2, time); game.village?.update(STEP * 2, time); }
      }
    },
    draw,
  },
});
