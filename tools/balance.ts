/**
 * Plays many matches and prints who won. `npm run balance [matches] [matchup] [first seed]`
 * Every matchup is independent, so they are shared out over the CPU cores.
 */
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { Match } from '../src/sim/match.ts';
import { campaign } from '../src/sim/campaign.ts';
import { VALLEY_GENERALS } from '../src/sim/generals.ts';
import { opponent } from '../src/sim/opponent.ts';
import * as Scripts from '../src/sim/players.ts';
import type { TerrainKind } from '../src/sim/terrain.ts';

const PLAYERS = {
  idle: () => Scripts.idle(), charge: () => Scripts.charge(), brace: () => Scripts.brace(),
  plan: () => Scripts.plan(), computer: () => opponent(),
  first: VALLEY_GENERALS[0]!, second: VALLEY_GENERALS[1]!, third: VALLEY_GENERALS[2]!,
  noTea: () => campaign({ rests: false }), noRaid: () => campaign({ raids: false }),
};
type Name = keyof typeof PLAYERS;
type Row = [Name, Name, TerrainKind];

const ROWS: Row[] = [
  ['charge', 'charge', 'flat'], ['plan', 'plan', 'flat'],
  ['charge', 'charge', 'hill'], ['plan', 'plan', 'hill'],
  ['charge', 'charge', 'ramp'],
  ['plan', 'charge', 'flat'], ['charge', 'plan', 'flat'],
  ['plan', 'charge', 'hill'], ['charge', 'plan', 'hill'],
  ['computer', 'computer', 'hill'], ['charge', 'computer', 'hill'], ['computer', 'charge', 'hill'], ['computer', 'plan', 'hill'], ['plan', 'computer', 'hill'], ['brace', 'computer', 'hill'],
  ['charge', 'brace', 'flat'], ['charge', 'brace', 'hill'], ['idle', 'computer', 'hill'],
];

/** Ten minutes each, so only when asked for: `npm run balance 24 valley`. */
const VALLEY: Row[] = [
  ['third', 'third', 'valley'], ['first', 'first', 'valley'], ['second', 'first', 'valley'], ['third', 'second', 'valley'],
  ['third', 'first', 'valley'], ['third', 'noTea', 'valley'], ['third', 'noRaid', 'valley'],
];

function run([a, b, terrain]: Row, n: number, from: number): string {
  let left = 0, right = 0, gain = 0, size = 0, hats = 0, rolled = 0, longest = 0, faces = 0, spent = 0;
  const falls: [number, number] = [0, 0];
  for (let i = 0; i < n; i++) {
    const m = Scripts.play(new Match({ seed: from + i, terrain }), PLAYERS[a](), PLAYERS[b]());
    if (m.winner === 0) left++;
    if (m.winner === 1) right++;
    gain += m.gained;
    size += Math.abs(m.gained);
    for (const s of [0, 1] as const) {
      const c = m.cost[s];
      falls[s] += c.falls; hats += c.hats; rolled += c.metersRolled; faces += c.faceplants;
      longest = Math.max(longest, c.longestRoll);
    }
    for (const f of m.fighters) spent += f.stamina / m.fighters.length;
  }
  const f = (v: number, d = 1) => (v / n).toFixed(d);
  return `${`${a} v ${b}`.padEnd(20)} ${terrain.padEnd(5)} left ${String(left).padStart(3)} right ${String(right).padStart(3)} of ${n}` +
    `  gain ${f(gain).padStart(5)} (size ${f(size)})  falls ${f(falls[0])}/${f(falls[1])} faces ${f(faces)} hats ${f(hats)}` +
    `  roll ${(rolled / Math.max(1, falls[0] + falls[1])).toFixed(1)}, longest ${longest.toFixed(0)}  stamina ${f(spent, 2)}`;
}

if (isMainThread) {
  const n = Number(process.argv[2] ?? 24);
  const only = process.argv[3];
  const from = Number(process.argv[4] ?? 1000);
  const rows = (only === 'valley' ? VALLEY : ROWS).filter((r) => !only || r.join(' ').includes(only));
  const out: string[] = [];
  let next = 0;
  const lane = async () => {
    while (next < rows.length) {
      const i = next++;
      out[i] = await new Promise<string>((ok, no) => {
        const w = new Worker(new URL(import.meta.url), { workerData: { row: rows[i], n, from } });
        w.once('message', ok);
        w.once('error', no);
      });
    }
  };
  const t0 = performance.now();
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 1) }, lane));
  console.log(out.join('\n'));
  console.log(`${rows.length * n} matches in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
} else {
  const { row, n, from } = workerData as { row: Row; n: number; from: number };
  parentPort!.postMessage(run(row, n, from));
}
