import type { Match, Order, Side } from '../sim/match.ts';
import type { Controls, Kind } from './controls.ts';
import { COAT_LIGHT, COUNTRY, css } from './look.ts';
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
const LOW = 0.35;

export class Hud {
  private readonly match: Match;
  private readonly controls: Controls;
  private readonly tags: { side: Side; squad: number; el: HTMLElement; bar: HTMLElement }[] = [];
  private readonly cards: { el: HTMLElement; count: HTMLElement; doing: HTMLElement; bar: HTMLElement }[] = [];
  private readonly buttons: { kind: Kind; el: HTMLElement }[] = [];
  private newsUntil = 0;

  constructor(match: Match, controls: Controls) {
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
        if (side === 0) el.append(Object.assign(document.createElement('b'), { textContent: String(s.id + 1) }));
        const { box, bar } = makeBar();
        el.append(box);
        $('tags').append(el);
        this.tags.push({ side, squad: s.id, el, bar });
      }
    }
    $('squads').replaceChildren();
    for (const s of match.squads[0]) {
      const el = document.createElement('button');
      const name = Object.assign(document.createElement('strong'), { textContent: String(s.id + 1) });
      const count = document.createElement('em');
      const doing = document.createElement('small');
      const { box, bar } = makeBar();
      el.append(name, count, doing, box);
      el.addEventListener('click', (e) => { controls.select([s.id], e.shiftKey); el.blur(); });
      $('squads').append(el);
      this.cards.push({ el, count, doing, bar });
    }
    $('orders').replaceChildren();
    for (const o of ORDERS) {
      const el = document.createElement('button');
      el.innerHTML = `<kbd>${o.key}</kbd><span>${o.name}</span><small>${o.hint}</small>`;
      el.addEventListener('click', () => { controls.order(o.kind); el.blur(); });
      $('orders').append(el);
      this.buttons.push({ kind: o.kind, el });
    }
    this.news(null);
  }

  news(line: string | null): void {
    const el = $('news');
    if (line) el.querySelector('span')!.textContent = line;
    el.classList.toggle('on', line !== null);
    this.newsUntil = this.match.time + 6;
  }

  update(stage: Stage, playing: boolean, paused = false): void {
    const { match, controls } = this;
    const g = match.gained;
    $('fill').style.width = `${50 + Math.max(-48, Math.min(48, (g / METER_RANGE) * 50))}%`;
    const who = Math.abs(g) < 0.05 ? 'Even' : `${Math.abs(g).toFixed(1)} m for ${g > 0 ? 'Round' : 'Square'}`;
    setText($('gain'), who, true);
    const left = Math.max(0, Math.ceil(match.seconds - match.time));
    setText($('clock'), paused ? 'Paused' : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
    $('bottom').classList.toggle('off', !playing);
    if (match.time > this.newsUntil || !playing) $('news').classList.remove('on');

    for (const t of this.tags) {
      const s = match.squads[t.side][t.squad]!;
      const show = playing && s.up > 0;
      t.el.style.display = show ? '' : 'none';
      if (!show) continue;
      const p = stage.screen(s.mx, s.mz, 2.7);
      t.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(${t.side === 0 ? '-88%' : '-12%'}, -100%)`;
      t.el.classList.toggle('on', t.side === 0 && controls.selected.has(t.squad));
      setBar(t.bar, s.stamina);
    }
    this.cards.forEach((c, i) => {
      const s = match.squads[0][i]!;
      c.el.classList.toggle('on', controls.selected.has(i));
      setText(c.count, `${s.up} up`);
      setText(c.doing, s.up === 0 ? 'Sulking' : DOING[s.order]);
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

export function showIntro(go: () => void): void {
  card(`<h1>Hill to Die On</h1>
    <p>You command ${COUNTRY[0]}. The other half of this hill belongs to ${COUNTRY[1]}, which is an outrage. Move the border. You have three minutes and no weapons.</p>
    <table>
      <tr><td>Left click or drag</td><td>Choose squads. Keys 1 to 4, or 5 for all.</td></tr>
      <tr><td>Right click</td><td>Walk there. On opponents: go and shove them.</td></tr>
      <tr><td>Right drag</td><td>Draw the line they stand on. Short is deep, long is thin.</td></tr>
      <tr><td>Q W E R</td><td>Push, hold, brace, fall back.</td></tr>
      <tr><td>Wheel and arrows</td><td>Look closer and around.</td></tr>
    </table>
    <p>Red faces are tired. Shoving downhill is easy and shoving uphill is not.</p>
    <button class="go">Start shoving</button>
    <p class="note">P pauses, M turns the sound off.</p>`, go);
}

export function showEnd(match: Match, go: () => void): void {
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
    </table>
    <button class="go">Another go</button>`, go);
}

export function hideCard(): void { $('card').classList.remove('on'); }

function card(html: string, go: () => void): void {
  $('paper').innerHTML = html;
  $('card').classList.add('on');
  const b = $('paper').querySelector<HTMLButtonElement>('.go')!;
  b.addEventListener('click', go, { once: true });
  b.focus();
}
