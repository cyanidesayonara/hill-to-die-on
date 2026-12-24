import type { Side } from '../sim/match.ts';

/**
 * Placeholder looks. The countries have no names yet, so they are called
 * after their shape. Shape comes first and color second: one side is round
 * and light, the other is square and dark, so they can be told apart without
 * seeing color at all. Skin tones come from one list shared by both.
 */
export const COUNTRY = ['Round Country', 'Square Country'] as const;
export const COAT = [0x3fb8c4, 0x7a2f6f] as const;
export const COAT_LIGHT = [0x9fe0e2, 0xb668a8] as const;
export const HAT = [0xf6f3e8, 0xf0c33c] as const;
export const TROUSERS = [0x2b5d6b, 0x3a2140] as const;
export const SKIN = [0xf3cfae, 0xe0ac82, 0xb97f57, 0x8a5a3c, 0x5f3d2a] as const;
export const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
export const other = (s: Side): Side => (s === 0 ? 1 : 0);
