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
async function open(screen: object = { viewport: { width: 1280, height: 720 } }, address = url) {
  const page = await browser.newPage(screen);
  page.on('pageerror', (e: Error) => problems.push(`page error: ${e.message}`));
  page.on('request', (r: { url(): string }) => { if (!/^(file|data|blob):/.test(r.url())) problems.push(`asked the network for ${r.url()}`); });
  await page.goto(address);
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
  check('starts with every squad chosen', (await look()).selected.length === 6);

  let p = await spot(0, 1);
  await page.mouse.click(p.x, p.y);
  check('a click chooses one squad', String((await look()).selected) === '1');
  p = await spot(0, 2);
  await page.keyboard.down('Shift');
  await page.mouse.click(p.x, p.y);
  await page.keyboard.up('Shift');
  check('shift adds a squad', String((await look()).selected) === '1,2');
  await page.keyboard.press('7');
  check('7 chooses all', (await look()).selected.length === 6);
  await page.keyboard.press('1');
  check('1 chooses the first', String((await look()).selected) === '0');

  const a = await ground(-12, 15.4);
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
  check('right click on opponents sends slingers near enough to throw', (await look()).orders[3] !== 'push' && (await look()).chase === 1);
  await page.keyboard.press('3');
  await page.mouse.click(p.x, p.y, { button: 'right' });
  await pass(0.1);
  check('and everyone else to shove', (await look()).orders[2] === 'push' && (await look()).chase === 2);
  await pass(4);
  check('and they keep after them', (await look()).chase === 2);
  await page.keyboard.press('w');
  await pass(0.1);
  check('until told to stop', (await look()).chase === 1 && (await look()).orders[2] === 'hold');
  await page.evaluate(() => {
    const { match } = (window as any).hill.game;
    for (const f of match.fighters) if (f.side === 0 && f.squad === 3) Object.assign(f, { state: 'sulk', since: 0, until: 5 });
  });
  await pass(1);
  await page.evaluate('hill.draw(0.1)');
  check('and a squad that is down forgets whom it was after', (await look()).chase === 0);

  await page.keyboard.press('6');
  p = await spot(1, 0);
  await page.mouse.click(p.x, p.y, { button: 'right' });
  await pass(0.1);
  check('6 is the thrower, and it throws at whoever is clicked', (await page.evaluate('hill.game.match.squads[0][5].aim')) === 0);
  await page.keyboard.press('q');
  await pass(0.1);
  check('a crew does not leave its machine to shove', (await look()).orders[5] !== 'push');

  await page.keyboard.press('p');
  await pass(0);
  check('P says it is paused', (await page.textContent('#clock')) === 'Paused');
  await page.keyboard.press('2');
  p = await ground(-9, 20);
  await page.mouse.click(p.x, p.y, { button: 'right' });
  const shown = await page.evaluate(() => {
    const h = (window as any).hill;
    const { x } = h.stage.want;
    h.draw(0, 0.1);
    return { target: h.game.match.squads[0][1].target, marks: h.game.controls.ghosts.count, x };
  });
  check('orders given in a pause show at once', shown.target !== null && Math.abs(shown.target.x + 9) < 1 && shown.marks > 0);
  await page.click('#clock');
  await pass(0);
  check('the clock is a button that goes on', (await page.textContent('#clock')) !== 'Paused');

  const zoomed = await page.evaluate('hill.stage.want.zoom');
  await page.mouse.wheel(0, -300);
  check('the wheel looks closer', (await page.evaluate('hill.stage.want.zoom')) < zoomed);
}

/** The same orders with fingers, on a screen the size of a phone. */
async function fingers(): Promise<void> {
  const page = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const cdp = await page.context().newCDPSession(page);
  type P = { x: number; y: number };
  const touch = (type: string, points: P[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => ({ ...p, id })) });
  const drag = async (a: P, b: P) => {
    await touch('touchStart', [a]);
    for (let i = 1; i <= 4; i++) await touch('touchMove', [{ x: a.x + ((b.x - a.x) * i) / 4, y: a.y + ((b.y - a.y) * i) / 4 }]);
    await touch('touchEnd', []);
  };
  const tap = async (p: P) => { await touch('touchStart', [p]); await touch('touchEnd', []); };
  const pass = (seconds: number) => page.evaluate((s: number) => { (window as any).hill.run(s); (window as any).hill.draw(1 / 60); }, seconds);
  const spot = (side: number, squad: number): Promise<P> => page.evaluate(([a, b]: number[]) => {
    const h = (window as any).hill;
    const f = h.game.match.fighters.find((q: any) => q.side === a && q.squad === b && q.state === 'up');
    return h.stage.screen(f.x, f.z, 0.8);
  }, [side, squad]);
  const ground = (x: number, z: number): Promise<P> => page.evaluate(([a, b]: number[]) => (window as any).hill.stage.screen(a, b, 0), [x, z]);
  const state = () => page.evaluate(() => {
    const g = (window as any).hill.game;
    const s = g.match.squads[0];
    return { selected: [...g.controls.selected].sort().join(), orders: s.map((q: any) => q.order), files: s.map((q: any) => q.files), chase: g.controls.chase.size, zoom: (window as any).hill.stage.want.zoom };
  });
  await pass(0);
  const box = await page.locator('.go').boundingBox();
  check('phone: the start button is on the screen', box !== null && box.y + box.height <= 390);
  await page.tap('.go');
  await pass(0.1);
  await tap(await spot(0, 1));
  check('phone: a tap chooses a squad', (await state()).selected === '1');
  await drag(await spot(0, 2), await ground(-3, 14));
  await pass(0.1);
  check('phone: dragging a squad sends it', (await state()).selected === '2' && (await state()).orders[2] === 'go');
  await drag(await spot(0, 1), await spot(1, 1));
  await pass(0.1);
  check('phone: dragging onto opponents goes for them', (await state()).orders[1] === 'push' && (await state()).chase === 1);
  await tap(await spot(0, 2));
  await drag(await ground(-4, 9), await ground(-4, 18));
  await pass(0.1);
  check(`phone: a line on the ground is a line to stand on (${(await state()).files[2]} wide)`, (await state()).files[2] >= 6);
  await page.tap('#squads .all');
  check('phone: the All button chooses all', (await state()).selected === '0,1,2,3,4,5');
  await page.tap('#orders button:nth-child(3)');
  await pass(0.05);
  check('phone: the order buttons work', (await state()).orders.every((o: string) => o === 'brace'));
  const zoom = (await state()).zoom;
  await touch('touchStart', [{ x: 380, y: 200 }, { x: 460, y: 200 }]);
  for (let i = 1; i <= 4; i++) await touch('touchMove', [{ x: 380 - i * 20, y: 200 }, { x: 460 + i * 20, y: 200 }]);
  await touch('touchEnd', []);
  await pass(0.05);
  const after = await state();
  check('phone: two fingers look closer and order nothing', after.zoom < zoom * 0.7 && after.orders.every((o: string) => o === 'brace') && after.selected === '0,1,2,3,4,5');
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
    const { geometries, textures } = h.stage.renderer.info.memory;
    return { geometries, textures, things: h.stage.scene.children.length };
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
  await finish();
  await page.click('.back');
  check('the end card leads back to the maps', (await phase()) === 'intro' && (await page.locator('.maps').count()) === 1);
  check(`nothing is left behind (${JSON.stringify(first)}, then ${JSON.stringify(later)})`,
    later.things === first.things && later.geometries <= first.geometries + 1 && later.textures <= first.textures);
}

/** A general who was beaten stays beaten, also after the page is closed. */
async function remember(): Promise<void> {
  const page = await open();
  const win = async () => page.evaluate(() => {
    const h = (window as any).hill;
    h.game.match.time = 179;
    h.game.match.border.fill(9);
    h.run(2);
    for (let i = 0; i < 20; i++) h.draw(0.1);
  });
  await page.click('.go');
  await win();
  await page.reload();
  check('the next general is still there after a visit', (await page.textContent('#paper')).includes('general 2 of 4'));
  await page.click('.maps button[data-map=valley]');
  check('and the other map has its own', !(await page.textContent('#paper')).includes('has sent general'));
  await page.click('.maps button[data-map=hill]');
  await page.click('.met .back');
  await page.reload();
  check('and the first one comes back when asked', !(await page.textContent('#paper')).includes('has sent general'));
}

/** The second map: chosen on the first page, and most of it out of sight. */
async function valley(touch: boolean): Promise<void> {
  const page = await open(touch ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : undefined);
  const name = touch ? 'valley, phone' : 'valley';
  const press = (q: string) => (touch ? page.tap(q) : page.click(q));
  const pass = (seconds: number) => page.evaluate((s: number) => { (window as any).hill.run(s); (window as any).hill.draw(1 / 60); }, seconds);
  const state = () => page.evaluate(() => {
    const h = (window as any).hill;
    const m = h.game.match;
    return {
      map: m.terrain.kind, selected: [...h.game.controls.selected].sort().join(), look: { ...h.stage.want },
      target: m.squads[0].map((s: any) => s.target && { x: s.target.x, z: s.target.z }), x: m.squads[0].map((s: any) => s.mx),
      shown: getComputedStyle(document.getElementById('map')!).display, things: h.stage.scene.children.length,
    };
  });
  await pass(0);
  const hill = await state();
  await press('.maps button[data-map=valley]');
  await pass(0);
  check(`${name}: the first page changes the map`, hill.map === 'hill' && (await state()).map === 'valley');
  await press('.maps button[data-map=hill]');
  await pass(0);
  check(`${name}: and back, with nothing left behind`, (await state()).things === hill.things && (await state()).shown === 'none');
  await press('.maps button[data-map=valley]');
  const go = await page.locator('.go').boundingBox();
  const size = page.viewportSize();
  check(`${name}: the start button is in sight`, go.y >= 0 && go.y + go.height <= size.height + 1);
  await press('.go');
  await pass(0.1);
  const map = await page.locator('#map').boundingBox();
  check(`${name}: the small map is in sight`, map.x >= 0 && map.x + map.width <= size.width && map.y >= 0 && map.y + map.height <= size.height);
  // The middle pass, which nobody can see from the camp.
  const at = { x: map.x + map.width * 0.5, y: map.y + map.height * 0.5 };
  await press('#squads button:nth-child(2)');
  if (touch) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
  await pass(0);
  let now = await state();
  check(`${name}: pressing the small map looks there and orders nothing`, Math.abs(now.look.x) < 3 && !now.target[1] && now.selected === '1');
  if (touch) {
    for (let i = 0; i < 60; i++) await page.evaluate('hill.stage.update(0.1)');
    const spot = await page.evaluate('hill.stage.screen(0, 42, 0)');
    await page.touchscreen.tap(spot.x, spot.y);
  } else await page.mouse.click(at.x, at.y, { button: 'right' });
  await pass(0.1);
  now = await state();
  check(`${name}: the chosen squad is sent to a place out of its sight`, !!now.target[1] && Math.hypot(now.target[1].x, now.target[1].z - 42) < 3 && !now.target[0]);
  await press('#squads button:nth-child(1)');
  await press('#squads button:nth-child(1)');
  now = await state();
  check(`${name}: a card pressed twice finds its squad`, Math.abs(now.look.x - now.x[0]) < 12);
  await pass(17);
  check(`${name}: and the squad gets there`, Math.abs((await state()).x[1]) < 8);
  // Everybody looks at the camp while that squad meets whoever comes.
  await page.evaluate('hill.stage.look(-44, 38, 0.6)');
  const called = () => page.evaluate(() => (window as any).hill.game.alarm.last);
  for (let i = 0; i < 40 && !(await called()); i++) await pass(1);
  const call = await called();
  check(`${name}: trouble out of sight calls the player`, call !== null && (await page.locator('#squads button.call').count()) === (call.squad === null ? 0 : 1));
  if (touch) { await press('#squads button:nth-child(2)'); await press('#squads button:nth-child(2)'); } else await page.keyboard.press(' ');
  now = await state();
  check(`${name}: and is one press away`, Math.abs(now.look.x - (touch ? now.x[1] : call.x)) < 12);
}

/** The story, from the first page to the last scene, by doing what it says. */
async function story(touch: boolean): Promise<void> {
  const name = touch ? 'story, phone' : 'story';
  const page = await open(touch ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true } : undefined, url.replace('?seed=5', ''));
  const press = (q: string) => (touch ? page.tap(q) : page.click(q));
  const pass = (seconds: number) => page.evaluate((s: number) => { (window as any).hill.run(s); (window as any).hill.draw(1 / 60); }, seconds);
  const state = () => page.evaluate(() => {
    const h = (window as any).hill;
    const g = h.game;
    return { phase: g.phase, chapter: h.chapter, scene: h.scene !== null, at: g.teacher?.at ?? -1, squads: g.match.squads[0].length, kind: g.match.terrain.kind, foe: g.match.squads[1][0].mx };
  });
  const text = (q: string) => page.textContent(q);
  const inside = async (q: string) => {
    const b = await page.locator(q).boundingBox();
    const v = page.viewportSize();
    return !!b && b.x >= 0 && b.y >= 0 && b.x + b.width <= v.width + 1 && b.y + b.height <= v.height + 1;
  };
  const spot = (side: number, squad: number) => page.evaluate(([a, b]: number[]) => {
    const h = (window as any).hill;
    const f = h.game.match.fighters.find((q: any) => q.side === a && q.squad === b && q.state === 'up');
    return h.stage.screen(f.x, f.z, 0.8);
  }, [side, squad]);
  const ground = (x: number, z: number) => page.evaluate(([a, b]: number[]) => (window as any).hill.stage.screen(a, b, 0), [x, z]);
  const cdp = touch ? await page.context().newCDPSession(page) : null;
  const send = async (from: { x: number; y: number }, to: { x: number; y: number }) => {
    if (!cdp) { await page.mouse.click(to.x, to.y, { button: 'right' }); return; }
    const t = (type: string, points: object[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    await t('touchStart', [{ ...from, id: 0 }]);
    for (let i = 1; i <= 4; i++) await t('touchMove', [{ x: from.x + ((to.x - from.x) * i) / 4, y: from.y + ((to.y - from.y) * i) / 4, id: 0 }]);
    await t('touchEnd', []);
  };

  await page.evaluate('hill.draw(0.016)');
  check(`${name}: the first page is the menu, and all of it can be reached`, (await inside('.go')) && (await page.locator('.chapters button').count()) === 7);
  await press('.go');
  check(`${name}: it starts with a scene`, (await state()).scene && (await state()).chapter === 0);
  await page.evaluate('hill.show(3)');
  check(`${name}: somebody says something`, (await text('#line b')) === 'Television' && (await text('#line span'))!.length > 20);
  const line = await text('#line span');
  await page.evaluate('hill.show(0.3)');
  if (touch) await page.touchscreen.tap(400, 180); else await page.keyboard.press(' ');
  await page.evaluate('hill.show(0.3)');
  if (touch) await page.touchscreen.tap(400, 180); else await page.mouse.click(600, 300);
  await page.evaluate('hill.show(0.3)');
  check(`${name}: a press goes on to the next line`, (await text('#line span')) !== line);
  await press('#skip');
  check(`${name}: and it can be skipped`, !(await state()).scene && (await state()).phase === 'playing');
  await pass(0.1);
  check(`${name}: the porter has something to say, in sight`, (await inside('#coach')) && (await text('#coach p'))!.includes(touch ? 'Tap' : 'Click'));
  check(`${name}: no order is shown before it is explained`, (await page.locator('#orders button:visible').count()) === 0);
  let p = await spot(0, 0);
  if (touch) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y);
  await pass(0.1);
  check(`${name}: choosing the squad is the first lesson`, (await state()).at === 1);
  await send(await spot(0, 0), await ground(-4, 16));
  await pass(9);
  check(`${name}: walking to the ring is the second`, (await state()).at === 2);
  await send(await spot(0, 0), await spot(1, 0));
  for (let i = 0; i < 40 && (await state()).at < 4; i++) await pass(1);
  check(`${name}: shoving is the third`, (await state()).at === 4);
  await press('#orders button[data-kind=hold]');
  for (let i = 0; i < 20 && (await state()).at < 5; i++) await pass(1);
  await press('#orders button[data-kind=brace]');
  for (let i = 0; i < 40 && (await state()).at < 6; i++) await pass(1);
  check(`${name}: resting and bracing come next`, (await state()).at >= 6);
  await press('#orders button[data-kind=push]');
  const asked = await page.evaluate('hill.game.match.time');
  for (let i = 0; i < 90 && (await state()).phase === 'playing'; i++) await pass(1);
  check(`${name}: and the last two lessons stay long enough to read`, (await page.evaluate('hill.game.match.time')) - asked > 9);
  for (let i = 0; i < 20; i++) await page.evaluate('hill.draw(0.1)');
  check(`${name}: the lesson ends by itself, with a page`, (await state()).phase === 'ended' && (await inside('.go')));

  // The other chapters: each has its scene, its map and its squads.
  const maps = ['meadow', 'meadow', 'hill', 'hill', 'valley', 'lake', 'hill'];
  const squads = [1, 3, 5, 6, 6, 6, 6];
  for (let n = 1; n < 7; n++) {
    // Win it, or report a victory: both go on.
    const won = n % 2 === 1;
    await page.evaluate((win: boolean) => {
      const h = (window as any).hill;
      if (h.game.phase === 'playing') { h.game.match.border.fill(win ? 9 : -9); h.game.match.finish(); h.run(0.1); }
      for (let i = 0; i < 20; i++) h.draw(0.1);
    }, won);
    const go = (await text('.go'))!;
    await press(go.startsWith('Try again') ? '.back' : '.go');
    const s = await state();
    check(`${name}: chapter ${n + 1} is next, with a scene`, s.chapter === n && s.scene);
    await page.evaluate('hill.show(400)');
    const t = await state();
    check(`${name}: which ends by itself in a match on the ${maps[n]}`, !t.scene && t.phase === 'playing' && t.kind === maps[n] && t.squads === squads[n]);
    if (n === 1) {
      const { foe } = t;
      await pass(3);
      check(`${name}: nobody comes while the porter explains`, Math.abs((await state()).foe - foe) < 0.5);
    }
    if (n === 5) {
      await pass(0.05);
      check(`${name}: favors are in sight`, (await inside('#air')) && (await page.locator('#air button:disabled').count()) === 3);
      await page.evaluate('hill.game.match.show.footage[0] = 1');
      await pass(0.05);
      if (touch) await page.tap('#air button:nth-of-type(1)'); else await page.keyboard.press('a');
      await pass(0.05);
      check(`${name}: and one press is tea for everybody`, (await page.evaluate('hill.game.match.show.used[0].tea')) === 1);
    }
  }
  await page.evaluate(() => {
    const h = (window as any).hill;
    h.game.match.border.fill(9); h.game.match.finish(); h.run(0.1);
    for (let i = 0; i < 20; i++) h.draw(0.1);
  });
  await press('.go');
  check(`${name}: the last page leads to the last scene`, (await state()).scene && (await state()).chapter === null);
  await page.evaluate('hill.show(400)');
  check(`${name}: and that to the menu, which remembers`, (await page.locator('.chapters').count()) === 1 && (await page.locator('.chapters em').count()) >= 3);
  await press('.settings button[data-do=music]');
  await page.reload();
  await page.waitForFunction('window.hill');
  check(`${name}: also after the page is closed`, (await text('.settings button[data-do=music]')) === 'Music off' && (await page.locator('.chapters em').count()) >= 3);
  await page.evaluate('hill.takeClock()');
  await press('.chapters button[data-chapter="3"]');
  await press('#skip');
  await pass(1);
  await press('#clock');
  await pass(0);
  check(`${name}: a pause has a way out`, await inside('#pause button[data-do=menu]'));
  await press('#pause button[data-do=menu]');
  check(`${name}: to the menu`, (await page.locator('.chapters').count()) === 1);
  // Everything a scene brings has to go again.
  const kept = async () => { await page.evaluate('hill.draw(0.016)'); return page.evaluate(() => ({ ...(window as any).hill.stage.renderer.info.memory })); };
  const before = await kept();
  for (const n of [0, 6]) { await press(`.chapters button[data-chapter="${n}"]`); await page.evaluate('hill.show(9)'); await page.evaluate('hill.menu()'); }
  const after = await kept();
  check(`${name}: scenes leave nothing behind (${JSON.stringify(before)}, then ${JSON.stringify(after)})`, after.geometries <= before.geometries + 1 && after.textures <= before.textures + 1);
}

await Promise.all([orders(), goAgain(), remember(), fingers(), valley(false), valley(true)]);
// Afterward, or six pages at once are too slow to trust.
await Promise.all([story(false), story(true)]);
await browser.close();
if (problems.length) { console.log(`\n${problems.length} problems:\n${problems.join('\n')}`); process.exit(1); }
console.log('\nEverything arrives, and the page never touches the network.');
