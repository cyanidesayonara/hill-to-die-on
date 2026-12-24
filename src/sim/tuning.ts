/**
 * Every number that decides how the match plays, with the reason beside it.
 * Lengths are meters, times are seconds, and a mass of 1 is one average
 * fighter in a padded coat. Forces are therefore accelerations of one fighter.
 */

// The field ---------------------------------------------------------------

/** Half the width. Wide enough to give ground, narrow enough to see at once.
 *  It was 26: nobody used the last meters and everybody looked small. */
export const FIELD_X = 20;
/** Bottom to top of the slope. A squad in one rank covers a quarter of it. */
export const FIELD_Z = 28;
/** Room kept free at the edges, so nobody stands inside a wall. */
export const EDGE = 0.8;

/** Steepest part of the mountain. Steeper than this and nobody can stay up. */
export const SLOPE = 0.27;
/** The spur down the middle, where the border starts. 1.7 m is head height:
 *  high enough to matter, low enough to see over from the camera. */
export const SPUR_HEIGHT = 1.7;
export const SPUR_WIDTH = 6.5;
/** The ground climbs again near each home, so the last meters are the hardest
 *  and an early lead does not decide the match. */
export const HOME_RISE = 0.17;
export const HOME_RISE_FROM = 11;

// The match ---------------------------------------------------------------

export const STEP = 1 / 60;
/** About three minutes, as in docs/PROTOTYPE.md. */
export const MATCH_SECONDS = 180;
/** Four squads: two to fight, one to go round, one to rest. Three left no
 *  reserve and five were too many to click. 32 a side is "about 30". */
export const SQUADS = 4;
export const SQUAD_SIZE = 8;
export const START_X = 9;
/** Less than this on average and it is called a draw. */
export const DRAW_METERS = 0.5;

// Bodies ------------------------------------------------------------------

export const RADIUS = 0.42;
/** Weight runs from slight to large. Shown as body size. */
export const MASS_MIN = 0.85;
export const MASS_MAX = 1.25;
/** Opponents keep a little more distance than friends, so two lines lock
 *  instead of sliding through each other's gaps. */
export const FOE_REACH = 1.18;
/** Contact is a stiff spring. High enough that a push from the back rank
 *  reaches the front in a few steps, low enough to be stable at STEP. */
export const CONTACT_K = 420;
export const CONTACT_DAMP = 9;
/** Opponents grab each other's coats: sideways slip is resisted. */
export const GRAPPLE = 0.5;
/** Someone walking back squeezes past everybody. They are out of the war. */
export const WALKBACK_SOFT = 0.1;

// Legs --------------------------------------------------------------------

/** The most a fresh fighter's boots hold on level ground. */
export const LEGS = 6;
/** Pull of the slope. Less than real gravity, or uphill would be hopeless:
 *  at the steepest part it takes about a quarter of a fresh fighter's legs. */
export const SLOPE_PULL = 5.5;
/** How fast legs answer. Short is snappy, long is heavy. */
export const LEG_LAG = 0.16;
/** What is left of the legs when stamina is gone. */
export const TIRED_LEGS = 0.3;

/** How much of the legs each order uses. Brace beats push for as long as the
 *  legs last, push beats hold, and walking into someone is weak. */
export const EFFORT = { go: 0.8, push: 1.25, hold: 1.0, brace: 2.1, fallback: 0.8 } as const;
/** Heels are dug in one way only. From the side a braced fighter is easy. */
export const BRACE_SIDE = 0.8;

export const SPEED = { go: 2.3, push: 1.7, hold: 1.2, brace: 0.4, fallback: 3.0 } as const;
/** A squad in contact, on average. At walking speed the loser slid off like
 *  furniture. This slow, every meter is felt. */
export const SHOVE_SPEED = 0.65;
export const WALKBACK_SPEED = 2.4;
/** Speed lost per unit of grade when climbing. */
export const CLIMB_SLOW = 1.5;

/** A squad heaves together. The rhythm is what makes the push read as heavy:
 *  a steady force looks like sliding furniture. */
export const HEAVE_PERIOD = 1.15;
export const HEAVE_REST = 0.72;
export const HEAVE_PEAK = 1.0;

// Tiring ------------------------------------------------------------------

/** A full push empties a fighter in about 20 seconds. */
export const TIRE_WORK = 0.042;
/** Extra cost of each meter climbed. */
export const TIRE_CLIMB = 0.055;
/** Braced fighters lean on their bones, not their muscles. */
export const BRACE_TIRE = 0.22;
/** Rest from empty to full takes about 15 seconds, so a rested reserve is
 *  worth having. */
export const REST = 0.07;
export const REST_BELOW = 0.3;

// Falling over ------------------------------------------------------------

/** Balance runs from 1 to 0. It drains while the push is more than the legs
 *  can hold, and there is time to see it coming. */
export const BALANCE_DRAIN = 0.28;
export const BALANCE_FROM = 0.95;
export const BALANCE_BACK = 0.3;
/** Caught between two crowds, a fighter can be stuck fast and still go over.
 *  Without this two equal lines leaned on each other all match and nobody
 *  fell. The tired and the light go first. */
export const SQUEEZE = 0.5;
/** Being shoved from the side or the back is much worse than from the front. */
export const FLANK = 2.0;
/** A push downhill counts for more, a push uphill for less. */
export const DOWNHILL_TOPPLE = 1.25;
/** Balance lost per meter per second of being driven backward. */
export const SLIDE_TOPPLE = 0.7;
export const TOPPLE_KICK = 2.4;

export const ROLL_PULL = 9.5;
export const ROLL_DRAG = 1.35;
export const ROLL_MAX_SPEED = 7.5;
export const ROLL_MIN_TIME = 0.9;
export const ROLL_MAX_TIME = 6;
export const ROLL_STOP_SPEED = 0.7;
/** Being hit by someone rolling costs balance per meter per second. A fast
 *  roller takes a tired fighter along, and hardly moves a braced one. */
export const BOWL = 0.6;
/** Slower than this a roller only bumps into people. Without a limit every
 *  fall started ten more and the whole match ended in a heap at the foot of
 *  the hill. */
export const BOWL_FROM = 2.8;
/** Rollers bounce over a crowd more than they plow through it. */
export const ROLL_SOFT = 0.2;

export const SULK_MIN = 6;
export const SULK_MAX = 10;
/** Rested by the sulk, but not fresh. */
export const SULK_STAMINA = 0.55;
/** Nobody walks back for longer than this. */
export const WALKBACK_MAX_TIME = 30;

/** Step away from someone who leans on you hard enough and they fall flat. */
export const LEAN_TO_FALL = 0.5;
export const FACEPLANT_TIME = 1.8;
export const FALLBACK_METERS = 6;

// The border --------------------------------------------------------------

/** One post per meter of slope. */
export const POSTS = FIELD_Z + 1;
/** Speed of a post with one unopposed fighter on it. */
export const POST_RATE = 0.35;
export const POST_MAX_SPEED = 0.8;
/** How far along the line one fighter reaches. */
export const POST_REACH = 1.3;
/** The tape between the posts pulls stragglers along. */
export const TAPE_PULL = 0.9;
/** The border never leaves the field. */
export const POST_LIMIT = FIELD_X - 3;
