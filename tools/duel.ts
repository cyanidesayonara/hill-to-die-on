/** One squad against one, order by order. `node tools/duel.ts` */
import { Match, type Arm, type Order } from '../src/sim/match.ts';
import type { TerrainKind } from '../src/sim/terrain.ts';

export interface Corner { order: Exclude<Order, 'go' | 'fallback'>; stamina?: number; files?: number; arm?: Arm }

/** Two squads toe to toe. Returns how the crowd moved and who fell. */
export function duel(seed: number, a: Corner, b: Corner, terrain: TerrainKind = 'flat', seconds = 12) {
  const m = new Match({ seed, terrain, squads: 1, seconds: 600, arms: [[a.arm ?? 'none'], [b.arm ?? 'none']] });
  const z = 14;
  [a, b].forEach((c, i) => {
    const side = i as 0 | 1;
    const home = side === 0 ? -1 : 1;
    m.command(side, { squads: [0], kind: 'go', x: home * 0.55, z, fx: -home, fz: 0, files: c.files ?? 4 });
  });
  for (let t = 0; t < 60 * 7; t++) m.step();
  m.stones.length = 0;
  m.fighters.forEach((f) => { f.stamina = (f.side === 0 ? a : b).stamina ?? 1; f.balance = 1; });
  m.command(0, { squads: [0], kind: a.order });
  m.command(1, { squads: [0], kind: b.order });
  const before = [m.cost[0].falls, m.cost[1].falls];
  const from = (m.squads[0][0]!.mx + m.squads[1][0]!.mx) / 2;
  for (let t = 0; t < 60 * seconds; t++) m.step();
  return {
    moved: (m.squads[0][0]!.mx + m.squads[1][0]!.mx) / 2 - from,
    falls: [m.cost[0].falls - before[0]!, m.cost[1].falls - before[1]!] as const,
    stamina: [m.squads[0][0]!.stamina, m.squads[1][0]!.stamina] as const,
  };
}

if (import.meta.main) {
  const N = 20;
  const show = (name: string, a: Corner, b: Corner, terrain: TerrainKind = 'flat') => {
    const cells = [4, 10, 18].map((seconds) => {
      let moved = 0, fa = 0, fb = 0, sa = 0, sb = 0;
      for (let i = 0; i < N; i++) {
        const r = duel(i, a, b, terrain, seconds);
        moved += r.moved; fa += r.falls[0]; fb += r.falls[1]; sa += r.stamina[0]; sb += r.stamina[1];
      }
      return `${seconds}s ${(moved / N).toFixed(1).padStart(5)} m, falls ${(fa / N).toFixed(1)}/${(fb / N).toFixed(1)}, stamina ${(sa / N).toFixed(2)}/${(sb / N).toFixed(2)}`;
    });
    console.log(`${name.padEnd(24)} ${cells.join('  |  ')}`);
  };
  show('push v push', { order: 'push' }, { order: 'push' });
  show('push v hold', { order: 'push' }, { order: 'hold' });
  show('push v brace', { order: 'push' }, { order: 'brace' });
  show('tired push v brace', { order: 'push', stamina: 0.2 }, { order: 'brace', stamina: 0.7 });
  show('push v tired push', { order: 'push' }, { order: 'push', stamina: 0.2 });
  show('push v tired brace', { order: 'push' }, { order: 'brace', stamina: 0.2 });
  show('push .6 v spent push', { order: 'push', stamina: 0.6 }, { order: 'push', stamina: 0 });
  show('deep push v wide push', { order: 'push', files: 2 }, { order: 'push', files: 8 });
  show('deep push v 4-wide', { order: 'push', files: 2 }, { order: 'push', files: 4 });
  show('push up v push down', { order: 'push' }, { order: 'push' }, 'ramp');
  show('push up v brace', { order: 'push' }, { order: 'brace' }, 'ramp');
}
