import { opponent } from './opponent.ts';
import { charge, plan, type Player } from './players.ts';

/** Shoves at once, however fresh the other side is. */
const NO_PATIENCE = -9;
/** Seconds between orders. The best general looks up every half second. */
const SLOW = 1.5;

/**
 * Whom the other side sends. Each one beats the one before him, which
 * test/generals.test.ts checks. Beat one and the next one comes.
 *
 * The first only knows one order. When the computer general came first, the
 * obvious thing to try, shoving at everybody, lost 39 matches of 40.
 */
export const GENERALS: readonly ((seed: number) => Player)[] = [
  () => charge(),
  (seed) => opponent(seed),
  () => plan(NO_PATIENCE, SLOW),
  () => plan(),
];
