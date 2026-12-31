import { CHAPTERS } from '../story/chapters.ts';
import type { Name } from './cast.ts';
import { card } from './hud.ts';
import { SUBTITLE } from './look.ts';
import type { Memory } from './memory.ts';

export interface Menu {
  memory: Memory;
  faces: Record<Name, string>;
  chapter: (n: number) => void;
  free: () => void;
  music: () => void;
  sound: () => void;
  /** Read again after a press. */
  hearing: () => { music: boolean; sound: boolean };
}

const $ = (id: string) => document.getElementById(id)!;
export const onOff = (what: string, on: boolean): string => `${what} ${on ? 'on' : 'off'}`;

/** The first page: go on with the story, or one of the other doors. */
export function showMenu(m: Menu): void {
  const { memory, faces } = m;
  const next = Math.min(memory.chapter, CHAPTERS.length - 1);
  const over = memory.chapter >= CHAPTERS.length;
  const fresh = memory.chapter === 0;
  const go = over ? 'Read it again from the start' : fresh ? 'Start the story' : `Go on: ${next + 1}. ${CHAPTERS[next]!.title}`;
  // Both generals face each other over the title, and neither goes first.
  card(`<div class="cast"><img src="${faces.general0}" alt="The Round General"><div><h1>Hill to Die On</h1><h2>${SUBTITLE}</h2></div><img src="${faces.general1}" alt="The Square General"></div>
    <p>Two countries, one mountain and a pebble that lies exactly on the border. Nobody gets hurt, except in the hat.</p>
    <p class="doors"><button class="go">${go}</button> <button class="free">Free match</button></p>
    <ol class="chapters">${CHAPTERS.map((c, i) => `<li><button data-chapter="${i}" class="${i === next && !over ? 'on' : ''}"><b>${i + 1}. ${c.title}</b>${memory.won.includes(i) ? '<em>Victory</em>' : ''}<small>${c.about}</small></button></li>`).join('')}</ol>
    <p class="settings"><button data-do="music">${onOff('Music', m.hearing().music)}</button> <button data-do="sound">${onOff('Sound', m.hearing().sound)}</button></p>`,
  () => m.chapter(over ? 0 : next));
  $('paper').querySelector('.free')!.addEventListener('click', m.free, { once: true });
  for (const b of $('paper').querySelectorAll<HTMLButtonElement>('.chapters button')) {
    b.addEventListener('click', () => m.chapter(Number(b.dataset.chapter)), { once: true });
  }
  for (const b of $('paper').querySelectorAll<HTMLButtonElement>('.settings button')) {
    const what = b.dataset.do as 'music' | 'sound';
    b.addEventListener('click', () => { m[what](); b.textContent = onOff(what === 'music' ? 'Music' : 'Sound', m.hearing()[what]); });
  }
}

/** The porter, or whoever has something to say during a match. */
export class Coach {
  private text = '';
  say(face: string, who: string, text: string | null, more = ''): void {
    const el = $('coach');
    el.classList.toggle('on', text !== null);
    if (text === null || text === this.text) { this.text = text ?? ''; return; }
    this.text = text;
    el.querySelector('img')!.src = face;
    el.querySelector('b')!.textContent = who;
    el.querySelector('p')!.textContent = text;
    el.querySelector('small')!.textContent = more;
    // Starts the little nod again.
    el.classList.remove('new');
    void el.offsetWidth;
    el.classList.add('new');
  }
}

/** The name of a chapter over the first seconds of it. */
export function showTitle(small: string, big: string): void {
  const el = $('title');
  el.querySelector('small')!.textContent = small;
  el.querySelector('span')!.textContent = big;
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');
}
