import type { MapName } from './hud.ts';

/** What the browser remembers between visits. It never leaves the device. */
export interface Memory {
  /** The general who waits on each map. */
  generals: Record<MapName, number>;
  /** The next chapter of the story, and the ones that were won. */
  chapter: number;
  won: number[];
  music: boolean;
  sound: boolean;
}

const KEY = 'hill-to-die-on';

export function remembered(): Memory {
  let was: Record<string, unknown> = {};
  try { was = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { /* nothing, or nonsense */ }
  const n = (v: unknown) => Math.max(0, Math.round(Number(v)) || 0);
  return {
    // The first version kept the generals at the top. Whoever comes back
    // finds them as they were.
    generals: { hill: n(was.hill), lake: n(was.lake), valley: n(was.valley) },
    chapter: n(was.chapter),
    won: Array.isArray(was.won) ? was.won.map(n) : [],
    music: was.music !== false,
    sound: was.sound !== false,
  };
}

export function remember({ generals, ...rest }: Memory): void {
  // A private window may refuse. Then it is forgotten.
  try { localStorage.setItem(KEY, JSON.stringify({ ...generals, ...rest })); } catch { /* no memory */ }
}
