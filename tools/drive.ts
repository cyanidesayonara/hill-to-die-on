/**
 * Plays the built page with a real mouse and keyboard, the way a person
 * would, and checks that every order arrives. `npm run build && npm run drive`
 */
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = `file://${resolve(import.meta.dirname, '../dist/index.html')}?seed=5`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const problems: string[] = [];
async function open() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e: Error) => problems.push(`page error: ${e.message}`));
  page.on('request', (r: { url(): string }) => { if (!/^(file|data|blob):/.test(r.url())) problems.push(`asked the network for ${r.url()}`); });
  await page.goto(url);
  await page.waitForFunction('window.hill');
  await page.evaluate('hill.takeClock()');
  return page;
}
const check = (what: string, ok: boolean) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) problems.push(what); };
type Look = { selected: number[]; orders: string[]; files: number[]; x: number[]; phase: string; time: number; targets: unknown[]; chase: number };

/** Every way to give an order. */
async function orders(): Promise<void> {
  const page = await open();
  const look = (): Promise<Look> => page.evaluate(() => {
    const g = (window as any).hill.game;
    const s = g.match.squads[0];
    return {
      selected: [...g.controls.selected].sort(), orders: s.map((q: any) => q.order), files: s.map((q: any) => q.files),
      x: s.map((q: any) => q.mx), phase: g.phase, time: g.match.time, targets: s.map((q: any) => q.target), chase: g.controls.chase.size,
    };
  });
  /** Lets some match time pass without waiting for a slow software renderer. */
  const pass = (seconds: number) => page.evaluate((s: number) => { (window as any).hill.run(s); (window as any).hill.draw(1 / 60); }, seconds);
  const spot = (side: number, squad: number) => page.evaluate(([a, b]: number[]) => {
    const h = (window as any).hill;
    const f = h.game.match.fighters.find((q: any) => q.side === a && q.squad === b && q.state === 'up');
    return h.stage.screen(f.x, f.z, 0.8);
  }, [side, squad]);
  const ground = (x: number, z: number) => page.evaluate(([a, b]: number[]) => (window as any).hill.stage.screen(a, b, 0), [x, z]);

  await pass(0);
  check('waits for the player before starting', (await look()).phase === 'intro');
  await page.click('.go');
  check('starts from the button', (await look()).phase === 'playing');
  check('starts with every squad chosen', (await look()).selected.length === 4);

  let p = await spot(0, 1);
  await page.mouse.click(p.x, p.y);
  check('a click chooses one squad', String((await look()).selected) === '1');
  p = await spot(0, 2);
  await page.keyboard.down('Shift');
  await page.mouse.click(p.x, p.y);
  await page.keyboard.up('Shift');
  check('shift adds a squad', String((await look()).selected) === '1,2');
  await page.keyboard.press('5');
  check('5 chooses all', (await look()).selected.length === 4);
  await page.keyboard.press('1');
  check('1 chooses the first', String((await look()).selected) === '0');

  const a = await ground(-14, 15.4);
  const b = await ground(-4, 27);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 5 });
  await page.mouse.up();
  check('a box chooses the squads in it', String((await look()).selected) === '2,3');

  await page.keyboard.press('1');
  const before = await look();
  p = await ground(-3, 6);
  await page.mouse.click(p.x, p.y, { button: 'right' });
  await pass(0.1);
  check('right click sends them walking', (await look()).orders[0] === 'go' && (await look()).targets[0] !== null);
  await pass(2);
  check('and they walk', (await look()).x[0]! > before.x[0]! + 1);

  await page.keyboard.press('2');
  const c = await ground(-4, 9);
  const d = await ground(-4, 11);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(d.x, d.y, { steps: 5 });
  await page.mouse.up({ button: 'right' });
  await pass(0.1);
  check(`a short line makes a deep squad (${(await look()).files[1]} wide)`, (await look()).files[1]! <= 3);

  await page.keyboard.press('3');
  for (const [key, order] of [['q', 'push'], ['w', 'hold'], ['e', 'brace'], ['r', 'fallback']] as const) {
    await page.keyboard.press(key);
    await pass(0.05);
    check(`${key.toUpperCase()} is ${order}`, (await look()).orders[2] === order);
  }
  await page.click('#orders button:nth-child(1)');
  await pass(0.05);
  check('the buttons give orders too', (await look()).orders[2] === 'push');
  await page.click('#squads button:nth-child(4)');
  check('the squad cards choose squads', String((await look()).selected) === '3');

  p = await spot(1, 3);
  await page.mouse.click(p.x, p.y, { button: 'right' });
  await pass(0.1);
  check('right click on opponents shoves them', (await look()).orders[3] === 'push' && (await look()).chase === 1);
  await pass(4);
  check('and keeps after them', (await look()).chase === 1);
  await page.keyboard.press('w');
  await pass(0.1);
  check('until told to stop', (await look()).chase === 0 && (await look()).orders[3] === 'hold');

  await page.keyboard.press('p');
  await pass(0);
  check('P says it is paused', (await page.textContent('#clock')) === 'Paused');
  await page.keyboard.press('p');

  const zoomed = await page.evaluate('hill.stage.want.zoom');
  await page.mouse.wheel(0, -300);
  check('the wheel looks closer', (await page.evaluate('hill.stage.want.zoom')) < zoomed);
}

/** The end of a match, and the next one, and the one after that. */
async function goAgain(): Promise<void> {
  const page = await open();
  const phase = () => page.evaluate('hill.game.phase');
  const finish = () => page.evaluate(() => {
    const h = (window as any).hill;
    h.run(400);
    for (let i = 0; i < 20; i++) h.draw(0.1);
  });
  // Counted after a frame: the renderer only knows what it has drawn.
  const kept = () => page.evaluate(() => {
    const h = (window as any).hill;
    h.run(20);
    h.draw(1 / 60);
    return { geometries: h.stage.renderer.info.memory.geometries, things: h.stage.scene.children.length };
  });
  await page.click('.go');
  const first = await kept();
  await finish();
  check('the match ends', (await phase()) === 'ended');
  check('and says what it cost', (await page.textContent('#paper')).includes('Hats lost'));
  await page.click('.go');
  check('another go starts a new match', (await phase()) === 'playing' && (await page.evaluate('hill.game.match.time')) < 0.1);
  await finish();
  await page.click('.go');
  const later = await kept();
  check(`nothing is left behind (${JSON.stringify(first)}, then ${JSON.stringify(later)})`,
    later.things === first.things && later.geometries <= first.geometries + 1);
}

await Promise.all([orders(), goAgain()]);
await browser.close();
if (problems.length) { console.log(`\n${problems.length} problems:\n${problems.join('\n')}`); process.exit(1); }
console.log('\nEverything arrives, and the page never touches the network.');
