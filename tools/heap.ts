/**
 * Frame time with every fighter in one heap. `npm run build && npm run heap`
 * Prints the machine too, because the numbers mean nothing without it. On a
 * machine with no graphics card the drawing itself is done by the processor,
 * so only the first two columns say anything about a real computer.
 */
import { createRequire } from 'node:module';
import { availableParallelism, cpus } from 'node:os';
import { resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const url = `file://${resolve(import.meta.dirname, '../dist/index.html')}`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const size of [8, 16, 32, 64]) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(`${url}?seed=3&size=${size}`);
  await page.waitForFunction('window.hill');
  const r = await page.evaluate(() => {
    const h = (window as any).hill;
    h.takeClock();
    h.begin();
    const { match } = h.game;
    // Everybody to one spot, and no computer general to talk them out of it.
    h.game.right = () => {};
    for (let i = 0; i < 6; i++) {
      for (const side of [0, 1]) match.command(side, { squads: [0, 1, 2, 3], kind: 'go', x: 0, z: 10 });
      h.run(2);
      for (const side of [0, 1]) match.command(side, { squads: [0, 1, 2, 3], kind: 'push' });
    }
    const middle = match.fighters.filter((f: any) => Math.hypot(f.x, f.z - 10) < 9).length;
    const time = (n: number, f: () => void) => { const t = performance.now(); for (let i = 0; i < n; i++) f(); return (performance.now() - t) / n; };
    const rules = time(120, () => match.step());
    const g = h.game;
    let t = 0;
    const poses = time(120, () => { t += 1 / 60; g.controls.update(1 / 60); g.crowd.update(1 / 60, t, 1); g.ground.update(1 / 60, t); g.extras.update(1 / 60, t); g.hud.update(h.stage, true); });
    const { renderer, scene, camera } = h.stage;
    const gl = renderer.getContext();
    const px = new Uint8Array(4);
    // Reading a pixel back waits for the picture to be finished.
    const draw = time(5, () => { renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); });
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return { n: match.fighters.length, middle, rules, poses, draw, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, card: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '?' };
  });
  if (size === 8) console.log(`${cpus()[0]?.model}, ${availableParallelism()} cores\nDrawn by: ${r.card}\n1920 x 1080\n`);
  console.log(`${String(r.n).padStart(4)} fighters, ${r.middle} in the heap: rules ${r.rules.toFixed(2)} ms, poses and page ${r.poses.toFixed(2)} ms, drawing ${r.draw.toFixed(0)} ms, ${r.calls} draw calls, ${(r.triangles / 1000).toFixed(0)}k triangles`);
  await page.close();
}
await browser.close();
