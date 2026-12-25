import type { Arm, Side } from '../sim/match.ts';

/**
 * Placeholder looks. The countries have no names yet, so they are called
 * after their shape. Shape comes first and color second: one side is round
 * and light, the other is square and dark, so they can be told apart without
 * seeing color at all. Skin tones come from one list shared by both.
 */
export const COUNTRY = ['Round Country', 'Square Country'] as const;
/** Santtu asked for a subtitle on 2026-12-24. This one is a proposal. */
export const SUBTITLE = 'Eleven Meters of Gravel';
export const COAT = [0x3fb8c4, 0x7a2f6f] as const;
export const COAT_LIGHT = [0x9fe0e2, 0xb668a8] as const;
export const HAT = [0xf6f3e8, 0xf0c33c] as const;
export const TROUSERS = [0x2b5d6b, 0x3a2140] as const;
export const SKIN = [0xf3cfae, 0xe0ac82, 0xb97f57, 0x8a5a3c, 0x5f3d2a] as const;
/** What a squad carries, in words and as a small sign for the tags. */
export const ARM_NAME: Record<Arm, string> = { none: 'Hands', shield: 'Shields', pole: 'Poles', mallet: 'Mallets', sling: 'Slings', pony: 'Riders', thrower: 'Thrower' };
const SIGN: Record<Arm, string> = {
  none: '',
  shield: '<circle cx="8" cy="8" r="6.2"/><circle cx="8" cy="8" r="2" class="hole"/>',
  pole: '<path d="M1.6 12.6 12.4 1.8l1.9 1.9L3.5 14.5z"/>',
  mallet: '<path d="M4.2 1h7.6v6.2H9.3V15H6.7V7.2H4.2z"/>',
  pony: '<path d="M1 7.5h7.6l2.2-5.3 1.3 1.3 3 2.4-1 1.8-2.3-.5-.7 3.1V15H9.2v-3.6H4.9V15H3V9.2L1 11z"/>',
  thrower: '<path d="M1.5 4.7 13.2.9l.6 1.8-4.9 1.6L13 15h-2.2L7.9 7 5 15H2.8L6.3 5.1 2.1 6.5z"/>',
  sling: '<circle cx="4.4" cy="11.4" r="3.2"/><circle cx="11" cy="8" r="2.3"/><circle cx="8.6" cy="2.9" r="1.7"/>',
};
export const sign = (a: Arm): string => `<svg viewBox="0 0 16 16" aria-hidden="true">${SIGN[a]}</svg>`;
export const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
export const other = (s: Side): Side => (s === 0 ? 1 : 0);

/** Drawing order of ground, rock and huts. What shows through them is next. */
export const BEHIND = -2;
