import type { Match, Order, Side } from '../sim/match.ts';
import type { Call } from './alarm.ts';
import type { Controls, Kind } from './controls.ts';
import { MATCHUP } from '../sim/players.ts';
import type { Supply } from '../sim/supply.ts';
import type { TerrainKind } from '../sim/terrain.ts';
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
  private newsUntil = 0;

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
      press(el, () => controls.order(o.kind));
      $('orders').append(el);
      this.buttons.push({ kind: o.kind, el });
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

  update(stage: Stage, playing: boolean, calls: readonly Call[], paused = false): void {
    const { match, controls } = this;
    const g = match.gained;
    $('fill').style.width = `${50 + Math.max(-48, Math.min(48, (g / (match.supply ? VALLEY_RANGE : METER_RANGE)) * 50))}%`;
    const who = Math.abs(g) < 0.05 ? 'Even' : `${Math.abs(g).toFixed(1)} m for ${g > 0 ? 'Round' : 'Square'}`;
    setText($('gain'), who, true);
    const left = Math.max(0, Math.ceil(match.seconds - match.time));
    setText($('clock'), paused ? 'Paused' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
    $('bottom').classList.toggle('off', !playing);
    if (match.time > this.newsUntil || !playing) $('news').classList.remove('on');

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

/** What the two maps are called on the first page. */
const MAPS: { kind: TerrainKind; name: string; about: string }[] = [
  { kind: 'hill', name: 'The mountain', about: 'One slope, three minutes. Start here.' },
  { kind: 'valley', name: 'The valley', about: 'Three passes, huts and tea. Ten minutes.' },
];
const STORY = {
  hill: 'Move the border. You have three minutes.',
  valley: 'Stand between the stakes to put up a hut, and the border goes round it. Porters carry tea to it. Without tea nobody rests properly, so mind your road and visit theirs.',
};
const FAR = {
  mouse: ['Small map', 'Click to look, right click to send. A bell and a red ring: trouble. Space goes there.'],
  touch: ['Small map', 'Touch it to look there. A bell and a red ring: trouble.'],
} as const;

export function showIntro(touch: boolean, map: TerrainKind, choose: (map: TerrainKind) => void, go: () => void, met: { line: string; reset: () => void } | null = null): void {
  const valley = map === 'valley';
  const how = [...HOW[touch ? 'touch' : 'mouse'], ...(valley ? [FAR[touch ? 'touch' : 'mouse']] : [])];
  card(`<h1>Hill to Die On</h1>
    <h2>${SUBTITLE}</h2>
    <p>You command ${COUNTRY[0]}. The other half of this ${valley ? 'valley' : 'hill'} belongs to ${COUNTRY[1]}, which is an outrage. ${STORY[valley ? 'valley' : 'hill']}</p>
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
    <button class="go">Start the incident</button>`, go);
  if (met) $('paper').querySelector('.back')!.addEventListener('click', met.reset, { once: true });
  for (const b of $('paper').querySelectorAll<HTMLButtonElement>('.maps button')) {
    b.addEventListener('click', () => choose(b.dataset.map as TerrainKind));
  }
}

export function showEnd(match: Match, next: string, go: () => void, back: () => void): void {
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
    </table>
    <p class="note">${next}</p>
    <button class="go">Another go</button> <button class="back">Choose a map</button>`, go);
  $('paper').querySelector('.back')!.addEventListener('click', back, { once: true });
}

function supplies(s: Supply): string {
  const huts = ([0, 1] as const).map((side) => s.huts.filter((h) => h.owner === side).length);
  const row = (name: string, [a, b]: number[]) => `<tr><td>${name}</td><td class="n">${a}</td><td class="n">${b}</td></tr>`;
  return row('Huts still standing', huts) + row('Tea left on the road', s.spilled);
}

export function hideCard(): void { $('card').classList.remove('on'); }

function card(html: string, go: () => void): void {
  $('paper').innerHTML = html;
  $('card').classList.add('on');
  const b = $('paper').querySelector<HTMLButtonElement>('.go')!;
  b.addEventListener('click', go, { once: true });
  // The page starts at its title, and the button is in sight anyway.
  b.focus({ preventScroll: true });
  $('card').scrollTop = 0;
}
