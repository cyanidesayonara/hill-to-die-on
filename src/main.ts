import type { InstancedMesh } from 'three';
import { Match } from './sim/match.ts';
import { campaign } from './sim/campaign.ts';
import { generals } from './sim/generals.ts';
import { plan, type Player } from './sim/players.ts';
import { STEP } from './sim/tuning.ts';
import { Alarm } from './view/alarm.ts';
import { Controls } from './view/controls.ts';
import { Crowd } from './view/crowd.ts';
import { Extras } from './view/extras.ts';
import { Ground } from './view/ground.ts';
import { hideCard, Hud, showEnd, showIntro } from './view/hud.ts';
import { COUNTRY } from './view/look.ts';
import { Minimap } from './view/minimap.ts';
import { News } from './view/news.ts';
import { Quality } from './view/quality.ts';
import { Sound } from './view/sound.ts';
import { Stage, TOUCH } from './view/stage.ts';
import { Village } from './view/village.ts';

/**
 * Settings for tests, given in the address:
 * ?seed=7   play a known match
 * ?watch    a script plays the left side
 * ?size=30  more fighters in a squad
 * ?general=3  start against the third general
 * ?map=valley  start on the second map
 */
const ask = new URLSearchParams(location.search);
const watch = ask.has('watch');
const size = Number(ask.get('size')) || undefined;
let seed = Number(ask.get('seed')) || (Date.now() % 1_000_000) + 1;

/** Frames longer than this are a hidden tab, not a slow computer. */
const LONGEST_FRAME = 0.1;

const canvas = document.getElementById('view') as HTMLCanvasElement;
const mapCanvas = document.getElementById('map') as HTMLCanvasElement;
const sound = new Sound();
let stage: Stage | null = null;

const MEMORY = 'hill-to-die-on';

type Phase = 'intro' | 'playing' | 'ended';
interface Game {
  match: Match; crowd: Crowd; ground: Ground; extras: Extras; controls: Controls; hud: Hud; news: News; alarm: Alarm;
  village: Village | null; minimap: Minimap | null;
  left: Player | null; right: Player; phase: Phase; owed: number; endAt: number; stop: AbortController;
}
let game: Game;
let paused = false;
/** Which general the other side has sent. Beat him and the next one comes,
 *  lose to him twice and the one before is back. */
let map: 'hill' | 'valley' = ask.get('map') === 'valley' ? 'valley' : 'hill';
const reached = remembered();
if (ask.has('general')) reached[map] = Number(ask.get('general')) - 1;
let general = known(map);
let losses = 0;
let time = 0;

/** How far the player got on each map, from an earlier visit. */
function remembered(): { hill: number; valley: number } {
  try {
    const { hill, valley } = JSON.parse(localStorage.getItem(MEMORY) ?? '{}');
    return { hill: Number(hill) || 0, valley: Number(valley) || 0 };
  } catch { return { hill: 0, valley: 0 }; }
}

/** The general who is waiting there. Whatever was stored, he exists. */
function known(on: 'hill' | 'valley'): number {
  return Math.min(generals(on).length - 1, Math.max(0, Math.round(reached[on]) || 0));
}

function send(n: number): void {
  general = n;
  reached[map] = n;
  // A private window may refuse. Then it is forgotten, as before.
  try { localStorage.setItem(MEMORY, JSON.stringify(reached)); } catch { /* no memory */ }
}

function build(): Game {
  const match = new Match({ seed, squadSize: size, terrain: map });
  if (!stage) stage = new Stage(canvas, match.terrain);
  stage.show(match.terrain);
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
  controls.onPause = () => { if (game.phase === 'playing') paused = !paused; };
  controls.onHelp = () => { if (alarm.last) view.goTo(alarm.last.x, alarm.last.z - 3); };
  controls.onMute = () => sound.mute(!sound.muted);
  return {
    village, minimap, match, crowd, ground, extras, controls, hud, alarm, news: new News(match),
    left: watch ? (supply ? campaign() : plan()) : null, right: generals(map)[general]!(),
    phase: 'intro', owed: 0, endAt: 0, stop,
  };
}

function begin(): void {
  hideCard();
  sound.start();
  sound.whistle();
  paused = false;
  game.phase = 'playing';
  game.controls.enabled = true;
  game.controls.select(game.match.squads[0].map((s) => s.id));
}

/** What each general is known for. */
const KNOWN_FOR = {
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

function step(): void {
  const { match, crowd, extras } = game;
  game.left?.(match, 0);
  game.right(match, 1);
  crowd.remember();
  match.step();
  crowd.react();
  extras.react();
  sound.update(match);
  if (game.alarm.update()) sound.bell();
  const line = game.news.update();
  if (line) game.hud.news(line);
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
  game.village?.update(dt, time);
  mapCanvas.classList.toggle('on', game.phase === 'playing' && game.minimap !== null);
  if (game.phase === 'playing') game.minimap?.update(stage!, game.controls.selected, game.alarm.calls);
  game.hud.update(stage!, game.phase === 'playing', game.alarm.calls, paused);
  if (game.endAt && time > game.endAt) { game.endAt = 0; showEnd(game.match, replaceGeneral(), again, () => { renew(); intro(); }); }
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
    map = to as 'hill' | 'valley';
    general = known(map);
    losses = 0;
    game.stop.abort();
    game = build();
    intro();
  }, begin, general === 0 ? null : {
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

game = build();
intro();
requestAnimationFrame(frame);

/** For the picture and timing tools: take the clock and move it by hand. */
Object.assign(window, {
  hill: {
    get game() { return game; },
    get stage() { return stage; },
    begin,
    takeClock(): void { manual = true; },
    run(seconds: number): void {
      for (let i = 0; i < Math.round(seconds / STEP) && game.phase === 'playing'; i++) {
        step();
        // Poses ease from frame to frame, so they need every one of them.
        if (i % 2 === 1) { time += STEP * 2; game.crowd.update(STEP * 2, time, 1); game.ground.update(STEP * 2, time); game.extras.update(STEP * 2, time); game.village?.update(STEP * 2, time); }
      }
    },
    draw,
  },
});
