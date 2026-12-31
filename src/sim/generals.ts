import { campaign, rush } from './campaign.ts';
import { opponent } from './opponent.ts';
import { parade, plan, viewer, type Player } from './players.ts';
import type { TerrainKind } from './terrain.ts';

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
 *
 * Only the better ones have a television, see viewer().
 */
export const HILL_GENERALS: readonly (() => Player)[] = [
  () => parade(),
  () => opponent(),
  () => viewer(plan(NO_PATIENCE, SLOW, false)),
  () => viewer(plan()),
];

/**
 * The same for the valley. The first never looks at a hut. The second puts
 * them up, but gives orders every four seconds, never sends anybody to the
 * tea, never thinks of the road behind the other side and waits for company
 * in front of every crowd.
 */
export const VALLEY_GENERALS: readonly (() => Player)[] = [
  () => rush(),
  () => campaign({ think: 4, rests: false, raids: false, waits: true }),
  () => viewer(campaign()),
];

export const generals = (map: TerrainKind): readonly (() => Player)[] => (map === 'valley' ? VALLEY_GENERALS : HILL_GENERALS);
