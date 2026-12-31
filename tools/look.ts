/**
 * Takes the pictures docs/PROTOTYPE.md asks for, from the built file opened
 * straight from disk. `npm run build && npm run look`, then look in out/.
 * Needs Playwright with Chromium on the machine; it is not a dependency.
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = resolve(import.meta.dirname, '../out');
mkdirSync(out, { recursive: true });
const page0 = `file://${resolve(import.meta.dirname, '../dist/index.html')}`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors: string[] = [];

type Shot = { name: string; seconds?: number; until?: 'topple' | 'roll' | 'sulk' | 'faceplant' | 'end'; after?: number; close?: number };
async function film(seed: number, shots: Shot[], size = { width: 1600, height: 900 }, query = '&watch', gray = false): Promise<void> {
  const page = await browser.newPage({ viewport: size });
  page.on('pageerror', (e: Error) => errors.push(e.message));
  page.on('console', (m: { type(): string; text(): string }) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`${page0}?seed=${seed}${query}`);
  await page.waitForFunction('window.hill');
  await page.waitForTimeout(400);
  await page.evaluate('hill.takeClock()');
  if (gray) await page.addStyleTag({ content: '#view, #top { filter: grayscale(1); }' });
  for (const s of shots) {
    await page.evaluate((s: Shot) => {
      const h = (window as any).hill;
      if (s.name === 'intro') { h.draw(0.016); return; }
      if (h.game.phase === 'intro') h.begin();
      const g = h.game;
      if (s.seconds) h.run(s.seconds);
      let who: any = null;
      if (s.until === 'end') { h.run(400); for (let i = 0; i < 14; i++) h.draw(0.16); }
      else if (s.until) {
        for (let i = 0; i < 60 * 90 && !who; i++) {
          h.run(1 / 30);
          who = g.match.fighters.find((f: any) =>
            s.until === 'topple' ? f.state === 'roll' && f.since < 0.25
            : s.until === 'roll' ? f.state === 'roll' && f.since > 0.8 && Math.hypot(f.vx, f.vz) > 3
            : s.until === 'faceplant' ? f.state === 'flat' && f.since > 0.3
            : f.state === 'sulk' && f.since > 1.2);
        }
        if (s.after) h.run(s.after);
      }
      if (s.close) {
        const f = who ?? g.match.fighters[8];
        h.stage.look(f.x, f.z, s.close);
      } else h.stage.look(0, 10.5, 1);
      h.draw(0.0001);
    }, s);
    await page.screenshot({ path: `${out}/${s.name}.png` });
  }
  await page.close();
}

const jobs: [number, Shot[]][] = [
  [7, [{ name: 'intro' }, { name: '1-start', seconds: 0.5 }, { name: '2-clash', seconds: 11 }, { name: '2-clash-close', close: 0.35 }, { name: '3-middle', seconds: 50 }]],
  [8, [{ name: '4-topple', until: 'topple', close: 0.3 }, { name: '5-roll', until: 'roll', close: 0.32 }, { name: '6-sulk', until: 'sulk', close: 0.3 }, { name: '7-faceplant', until: 'faceplant', close: 0.3 }]],
  [9, [{ name: '8-late', seconds: 150 }, { name: '9-end', until: 'end' }]],
];
/** The second map: the camp, a pass and all of it at once. */
async function valley(): Promise<void> {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e: Error) => errors.push(e.message));
  await page.goto(`${page0}?seed=5&watch&map=valley&general=3`);
  await page.waitForFunction('window.hill');
  await page.evaluate('hill.takeClock()');
  for (const [name, seconds, x, z, zoom] of [['v1-camp', 1, -36, 38, 1], ['v2-pass', 75, 0, 39, 0.8], ['v3-all', 0, 0, 40, 2.4], ['v4-late', 240, 0, 40, 2.4]] as const) {
    await page.evaluate(([s, x, z, zoom]: number[]) => {
      const h = (window as any).hill;
      if (h.game.phase === 'intro') h.begin();
      if (s) h.run(s);
      h.stage.look(x, z, zoom);
      h.draw(0.0001);
    }, [seconds, x, z, zoom]);
    await page.screenshot({ path: `${out}/${name}.png` });
  }
  await page.close();
}

/** A few moments of the story, and its menu. */
async function story(): Promise<void> {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e: Error) => errors.push(e.message));
  await page.goto(page0);
  await page.waitForFunction('window.hill');
  await page.evaluate('hill.takeClock()');
  const take = async (name: string, what: string) => { await page.evaluate(what); await page.screenshot({ path: `${out}/${name}.png` }); };
  await take('s0-menu', 'hill.draw(0.016)');
  for (const [n, seconds] of [[0, 13], [1, 6], [2, 8], [3, 8], [4, 8], [5, 16], [6, 8]] as const) await take(`s${n + 1}-scene`, `hill.story(${n}); hill.show(${seconds})`);
  await take('s8-scene', 'hill.finale(); hill.show(16)');
  await take('s9-lake', 'hill.story(5, true); hill.run(20); for (let i = 0; i < 9; i++) hill.draw(0.1)');
  await page.close();
}

await Promise.all([
  ...jobs.map(([seed, shots]) => film(seed, shots)),
  // Without color: can the two sides still be told apart?
  film(10, [{ name: 'gray', seconds: 40 }], undefined, undefined, true),
  valley(),
  story(),
]);
await browser.close();
console.log(errors.length ? `Errors on the page:\n${errors.join('\n')}` : `No errors on the page. Pictures are in ${out}`);
if (errors.length) process.exit(1);
