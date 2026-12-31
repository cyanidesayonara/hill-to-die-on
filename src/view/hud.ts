import type { Match, Order, Side } from '../sim/match.ts';
import { FAVORS, type Favor } from '../sim/show.ts';
import type { Call } from './alarm.ts';
import type { Controls, Kind } from './controls.ts';
import { MATCHUP } from '../sim/players.ts';
import { FAVORS_KEPT } from '../sim/tuning.ts';
import type { Supply } from '../sim/supply.ts';
import { ARM_NAME, COAT_LIGHT, COUNTRY, css, sign, SUBTITLE } from './look.ts';
import { statement } from './news.ts';
import type { Stage } from './stage.ts';

const $ = (id: string) => document.getElementById(id)!;
const DOING: Record<Order, string> = {
  go: 'Walking', push: 'Pushing', hold: 'Holding', brace: 'Braced', fallback: 'Falling back',
};
const ORDERS: { kind: Kind; name: string; key: string; hint: string }[] = [
  { kind: 'push', name: 'Push', key: 'Q', hint: 'Strong. Tiring.' },
  { kind: 'hold', name: 'Hold', key: 'W', hint: 'Stand and rest.' },
  { kind: 'brace', name: 'Brace', key: 'E', hint: 'Beats a push.' },
  { kind: 'fallback', name: 'Fall back', key: 'R', hint: 'Let them trip.' },
];
const FAVOR: Record<Favor, { name: string; key: string; hint: string; icon: string }> = {
  tea: { name: 'Tea', key: 'A', hint: 'Breath for all', icon: '<path d="M2 4h9v2h1.5A2.5 2.5 0 0 1 12.5 11H11a4 4 0 0 1-4 3H6a4 4 0 0 1-4-4zM11 7.5v2h1.3a1 1 0 0 0 0-2z"/>' },
  band: { name: 'Band', key: 'S', hint: 'Sulkers return', icon: '<path d="M5 2l9-1.5V11a2.5 2.2 0 1 1-1.6-2V4L6.6 5v7.5A2.5 2.2 0 1 1 5 10.500z"/>' },
  holiday: { name: 'Holiday', key: 'D', hint: 'Nobody fights', icon: '<path d="M7.2 8H1a7 7 0 0 1 14 0H8.800v5a2.2 2.2 0 0 1-4.4 0H6a.6.6 0 0 0 1.2 0z"/>' },
};
/** Meters at the end of the bar. */
const METER_RANGE = 12;
/** The valley is wider, and a whole pass can change hands. */
const VALLEY_RANGE = 24;
const LOW = 0.35;
/** Room a tag takes, in pixels. */
const TAG = { w: 92, h: 21 };

/** Buttons act when the finger or the mouse goes down. After a drag, a phone
 *  sends no click for a third of a second, and orders got lost. */
function press(el: HTMLElement, act: (shift: boolean) => void): void {
  el.addEventListener('pointerdown', (e) => { if (e.button === 0) act(e.shiftKey); });
  // A click without a pointer is the keyboard.
  el.addEventListener('click', (e) => { if (e.detail === 0) act(e.shiftKey); else el.blur(); });
}

export class Hud {
  private readonly match: Match;
  private readonly controls: Controls;
  private readonly tags: { side: Side; squad: number; el: HTMLElement; bar: HTMLElement }[] = [];
  private readonly cards: { el: HTMLElement; count: HTMLElement; doing: HTMLElement; bar: HTMLElement }[] = [];
  private readonly buttons: { kind: Kind; el: HTMLElement }[] = [];
  private readonly favors: { favor: Favor; el: HTMLButtonElement }[] = [];
  private readonly live = document.createElement('div');
  private newsUntil = 0;
  private known = 'none yet';

  constructor(match: Match, controls: Controls, stage: Stage) {
    this.match = match;
    this.controls = controls;
    for (const side of [0, 1] as const) {
      const n = $(`name${side}`);
      n.textContent = COUNTRY[side];
      n.style.setProperty('--c', css(COAT_LIGHT[side]));
      n.style.setProperty('--r', side === 0 ? '50%' : '0');
    }
    $('fill').style.background = css(COAT_LIGHT[0]);
    $('meter').style.background = css(COAT_LIGHT[1]);
    $('tags').replaceChildren();
    for (const side of [0, 1] as const) {
      for (const s of match.squads[side]) {
        const el = document.createElement('div');
        el.className = 'tag';
        const flag = document.createElement('b');
        flag.innerHTML = `${side === 0 ? s.id + 1 : ''}${sign(s.arm)}`;
        el.append(flag);
        const { box, bar } = makeBar();
        el.append(box);
        $('tags').append(el);
        this.tags.push({ side, squad: s.id, el, bar });
      }
    }
    $('squads').replaceChildren();
    for (const s of match.squads[0]) {
      const el = document.createElement('button');
      const name = document.createElement('strong');
      name.innerHTML = `${s.id + 1}${sign(s.arm)}<span>${ARM_NAME[s.arm]}</span>`;
      const count = document.createElement('em');
      const doing = document.createElement('small');
      const { box, bar } = makeBar();
      el.append(name, count, doing, box);
      press(el, (shift) => {
        // A second press on the same card looks at the squad.
        if (!shift && controls.selected.size === 1 && controls.selected.has(s.id)) stage.goTo(s.mx, s.mz - 3);
        controls.select([s.id], shift);
      });
      $('squads').append(el);
      this.cards.push({ el, count, doing, bar });
    }
    const all = document.createElement('button');
    all.className = 'all';
    all.textContent = 'All';
    press(all, () => controls.select(match.squads[0].map((s) => s.id)));
    $('squads').append(all);
    $('orders').replaceChildren();
    for (const o of ORDERS) {
      const el = document.createElement('button');
      el.innerHTML = `<kbd>${o.key}</kbd><span>${o.name}</span><small>${o.hint}</small>`;
      el.dataset.kind = o.kind;
      press(el, () => controls.order(o.kind));
      $('orders').append(el);
      this.buttons.push({ kind: o.kind, el });
    }
    this.live.className = 'live';
    $('tags').append(this.live);
    const air = $('air');
    air.classList.toggle('on', false);
    air.replaceChildren();
    if (match.show) {
      const head = document.createElement('div');
      head.innerHTML = '<b>LIVE</b><span>Sympathy</span><div class="fund"><i></i></div><div class="fund them"><i></i></div>';
      air.append(head);
      for (const favor of FAVORS) {
        const f = FAVOR[favor];
        const el = document.createElement('button');
        el.innerHTML = `<kbd>${f.key}</kbd><svg viewBox="0 0 16 16" aria-hidden="true">${f.icon}</svg><span>${f.name}</span><small>${f.hint}</small>`;
        el.setAttribute('aria-label', `${f.name}: ${f.hint}`);
        press(el, () => controls.onFavor(favor));
        air.append(el);
        this.favors.push({ favor, el });
      }
    }
    // Fingers have no P, and a mouse may as well use it.
    $('clock').onclick = () => { $('clock').blur(); controls.onPause(); };
    this.news(null);
  }

  news(line: string | null): void {
    const el = $('news');
    if (line) el.querySelector('span')!.textContent = line;
    el.classList.toggle('on', line !== null);
    this.newsUntil = this.match.time + 6;
  }

  /** Only the orders that have been explained. */
  know(kinds: readonly string[]): void {
    if (kinds.join() === this.known) return;
    this.known = kinds.join();
    for (const b of this.buttons) b.el.style.display = kinds.includes(b.kind) ? '' : 'none';
    $('orders').style.visibility = kinds.length ? '' : 'hidden';
  }

  private air(stage: Stage, playing: boolean): void {
    const { show } = this.match;
    $('air').classList.toggle('on', playing && show !== null);
    this.live.classList.toggle('on', playing && show !== null);
    if (!show || !playing) return;
    const p = stage.screen(show.at.x, Math.min(this.match.terrain.depth, show.at.z + show.wide), 0.4);
    this.live.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
    setText(this.live, this.match.holiday > 0 ? 'HOLIDAY' : `LIVE ${Math.ceil(show.left)}`);
    ([0, 1] as const).forEach((side) => {
      const bar = $('air').querySelectorAll<HTMLElement>('.fund i')[side]!;
      bar.style.transform = `scaleX(${(show.footage[side] / FAVORS_KEPT).toFixed(3)})`;
      bar.classList.toggle('full', show.ready(side));
    });
    for (const f of this.favors) f.el.disabled = !show.can(0, f.favor);
  }

  update(stage: Stage, playing: boolean, calls: readonly Call[], paused = false): void {
    const { match, controls } = this;
    const g = match.gained;
    $('fill').style.width = `${50 + Math.max(-48, Math.min(48, (g / (match.supply ? VALLEY_RANGE : METER_RANGE)) * 50))}%`;
    const who = Math.abs(g) < 0.05 ? 'Even' : `${Math.abs(g).toFixed(1)} m for ${g > 0 ? 'Round' : 'Square'}`;
    setText($('gain'), who, true);
    const left = Math.max(0, Math.ceil(match.seconds - match.time));
    const endless = !Number.isFinite(match.seconds);
    setText($('clock'), paused ? 'Paused' : endless ? 'Lesson' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
    $('pause').classList.toggle('on', playing && paused);
    $('bottom').classList.toggle('off', !playing);
    $('top').classList.toggle('off', !playing && !match.over);
    if (match.time > this.newsUntil || !playing) $('news').classList.remove('on');
    this.air(stage, playing);

    const put: { x: number; y: number }[] = [];
    for (const t of this.tags) {
      const s = match.squads[t.side][t.squad]!;
      const show = playing && s.up > 0;
      t.el.style.display = show ? '' : 'none';
      if (!show) continue;
      const p = stage.screen(s.mx, s.mz, 2.7);
      p.x -= t.side === 0 ? TAG.w * 0.88 : TAG.w * 0.12;
      // In a crush the tags stack up, or none of them can be read.
      for (let tries = 0; tries < 8; tries++) {
        const hit = put.find((q) => Math.abs(q.x - p.x) < TAG.w && Math.abs(q.y - p.y) < TAG.h);
        if (!hit) break;
        p.y = hit.y - TAG.h;
      }
      put.push(p);
      t.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translateY(-100%)`;
      if (t.side === 1) {
        // Only for one squad at a time: with more, the answer is "it depends".
        const one = controls.selected.size === 1 ? match.squads[0][[...controls.selected][0]!] : undefined;
        const odds = one ? MATCHUP[one.arm][s.arm] ?? 0 : 0;
        t.el.classList.toggle('good', odds > 0);
        t.el.classList.toggle('bad', odds < 0);
      }
      t.el.classList.toggle('on', t.side === 0 && controls.selected.has(t.squad));
      setBar(t.bar, s.stamina);
    }
    this.cards.forEach((c, i) => {
      const s = match.squads[0][i]!;
      c.el.classList.toggle('on', controls.selected.has(i));
      c.el.classList.toggle('call', calls.some((q) => q.squad === i));
      setText(c.count, String(s.up));
      const tea = s.order === 'hold' && !s.contact && match.supply?.table(s) ? 'Drinking tea' : DOING[s.order];
      setText(c.doing, s.up === 0 ? 'Sulking' : tea);
      setBar(c.bar, s.up ? s.stamina : 0);
    });
    for (const b of this.buttons) {
      const on = [...controls.selected].some((id) => match.squads[0][id]!.order === b.kind);
      b.el.classList.toggle('on', on);
    }
  }
}

function makeBar(): { box: HTMLElement; bar: HTMLElement } {
  const box = document.createElement('div');
  const bar = document.createElement('i');
  box.className = 'bar';
  box.append(bar);
  return { box, bar };
}
function setBar(bar: HTMLElement, v: number): void {
  bar.style.transform = `scaleX(${v.toFixed(2)})`;
  bar.classList.toggle('low', v < LOW);
}
function setText(el: HTMLElement, text: string, span = false): void {
  if (el.dataset.text === text) return;
  el.dataset.text = text;
  if (span) el.innerHTML = `<span>${text}</span>`;
  else el.textContent = text;
}

/** Fingers and mice give the same orders in different ways. */
const HOW = {
  mouse: [
    ['Click or drag', 'Choose squads. Keys 1 to 6, or 7 for all.'],
    ['Right click', 'Walk there. On opponents: go and get them.'],
    ['Right drag', 'Draw the line they stand on. Short is deep, long is thin.'],
    ['Q W E R', 'Push, hold, brace, fall back.'],
    ['Wheel and arrows', 'Look closer and around. M is silence.'],
    ['A S D', 'Favors from the ministry: tea, a band, a holiday.'],
    ['P or the clock', 'Pause. You can look around and give orders meanwhile.'],
  ],
  touch: [
    ['Tap a squad', 'Choose it. Tap its card twice to find it.'],
    ['Drag from a squad', 'Send it there. Onto opponents: go and get them.'],
    ['Drag on the ground', 'Draw the line they stand on.'],
    ['Two fingers', 'Look closer and around.'],
    ['Tap the clock', 'Pause. You can look around and give orders meanwhile.'],
  ],
} as const;

/** The maps of a free match. */
export type MapName = 'hill' | 'lake' | 'valley';
const MAPS: { kind: MapName; name: string; about: string }[] = [
  { kind: 'hill', name: 'The mountain', about: 'One slope, four ledges. Three minutes.' },
  { kind: 'lake', name: 'The lake', about: 'Ice, and one island. Three minutes.' },
  { kind: 'valley', name: 'The valley', about: 'Three passes, huts and tea. Ten minutes.' },
];
const STORY = {
  hill: 'Move the border. You have three minutes.',
  lake: 'Move the border. Boots do not hold on ice, except on the island.',
  valley: 'Stand between the stakes to put up a hut, and the border goes round it. Porters carry tea to it. Without tea nobody rests properly, so mind your road and visit theirs.',
};
const FAR = {
  mouse: ['Small map', 'Click to look, right click to send. A bell and a red ring: trouble. Space goes there.'],
  touch: ['Small map', 'Touch it to look there. A bell and a red ring: trouble.'],
} as const;

export function showIntro(touch: boolean, map: MapName, choose: (map: MapName) => void, go: () => void, menu: () => void, met: { line: string; reset: () => void } | null = null): void {
  const valley = map === 'valley';
  const place = valley ? 'valley' : map === 'lake' ? 'lake' : 'hill';
  const how = [...HOW[touch ? 'touch' : 'mouse'], ...(valley ? [FAR[touch ? 'touch' : 'mouse']] : [])];
  card(`<h1>Hill to Die On</h1>
    <h2>${SUBTITLE}</h2>
    <p>You command ${COUNTRY[0]}. The other half of this ${place} belongs to ${COUNTRY[1]}, which is an outrage. ${STORY[place]} Falling over in the white frame earns sympathy, and sympathy earns favors.</p>
    <div class="maps">${MAPS.map((m) => `<button data-map="${m.kind}" class="${m.kind === map ? 'on' : ''}">${m.name}<small>${m.about}</small></button>`).join('')}</div>
    ${met ? `<p class="met">${met.line} <button class="back">Ask for the first one</button></p>` : ''}
    <ul class="rack">
      <li>${sign('shield')}<b>Shields</b> beat poles and stones</li>
      <li>${sign('pole')}<b>Poles</b> beat mallets</li>
      <li>${sign('mallet')}<b>Mallets</b> beat shields</li>
      <li>${sign('sling')}<b>Slings</b> throw from afar, and fear company</li>
      <li>${sign('pony')}<b>Riders</b> bowl people over, but not poles</li>
      <li>${sign('thrower')}<b>The thrower</b> drops sacks where people stand</li>
    </ul>
    <table>${how.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>
    <p class="note">Red faces are tired. Gray rock is too steep${valley ? '' : ' to push up, and ponies will not try'}. A red ring on the ground is a sack on its way${valley ? '' : ': step out of it'}.</p>
    <button class="go">Start the incident</button> <button class="menu">Menu</button>`, go);
  $('paper').querySelector('.menu')!.addEventListener('click', menu, { once: true });
  if (met) $('paper').querySelector('.back')!.addEventListener('click', met.reset, { once: true });
  for (const b of $('paper').querySelectorAll<HTMLButtonElement>('.maps button')) {
    b.addEventListener('click', () => choose(b.dataset.map as MapName));
  }
}

/** What the buttons at the end are called, and where they lead. */
export interface Next { say: string; go: [string, () => void]; back: [string, () => void]; menu: () => void }

export function showEnd(match: Match, next: Next): void {
  const g = match.gained;
  const title = match.winner === null ? 'The border is where it was'
    : `${Math.abs(g).toFixed(1)} meters of gravel for ${COUNTRY[match.winner]}`;
  const [a, b] = match.cost;
  const row = (name: string, f: (c: typeof a) => string) =>
    `<tr><td>${name}</td><td class="n">${f(a)}</td><td class="n">${f(b)}</td></tr>`;
  const time = (s: number) => `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`;
  card(`<h1>${title}</h1>
    <blockquote><b>${COUNTRY[0]}:</b> ${statement(match, 0)}</blockquote>
    <blockquote><b>${COUNTRY[1]}:</b> ${statement(match, 1)}</blockquote>
    <table>
      <thead><tr><th>What it cost</th><th class="n">${COUNTRY[0]}</th><th class="n">${COUNTRY[1]}</th></tr></thead>
      ${row('Fell down the hill', (c) => String(c.falls))}
      ${row('Fell on their own face', (c) => String(c.faceplants))}
      ${row('Meters rolled', (c) => c.metersRolled.toFixed(0))}
      ${row('Longest single roll', (c) => `${c.longestRoll.toFixed(0)} m`)}
      ${row('Hats lost', (c) => `${c.hats} of ${match.fighters.length / 2}`)}
      ${row('Time spent sulking', (c) => time(c.sulkSeconds))}
      ${match.supply ? supplies(match.supply) : ''}
      ${match.show ? row('Falls on television', (c) => String(match.show!.filmed[c === a ? 0 : 1])) : ''}
    </table>
    <p class="note">${next.say}</p>
    <button class="go">${next.go[0]}</button> <button class="back">${next.back[0]}</button> <button class="menu">Menu</button>`, next.go[1]);
  $('paper').querySelector('.back')!.addEventListener('click', next.back[1], { once: true });
  $('paper').querySelector('.menu')!.addEventListener('click', next.menu, { once: true });
}

function supplies(s: Supply): string {
  const huts = ([0, 1] as const).map((side) => s.huts.filter((h) => h.owner === side).length);
  const row = (name: string, [a, b]: number[]) => `<tr><td>${name}</td><td class="n">${a}</td><td class="n">${b}</td></tr>`;
  return row('Huts still standing', huts) + row('Tea left on the road', s.spilled);
}

export function hideCard(): void { $('card').classList.remove('on'); }

export function card(html: string, go: () => void): void {
  $('paper').innerHTML = html;
  $('card').classList.add('on');
  const b = $('paper').querySelector<HTMLButtonElement>('.go')!;
  b.addEventListener('click', go, { once: true });
  // The page starts at its title, and the button is in sight anyway.
  b.focus({ preventScroll: true });
  $('card').scrollTop = 0;
}
