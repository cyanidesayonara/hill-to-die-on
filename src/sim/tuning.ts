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

/** Where the rock faces are. Between them are four ledges, one for each squad,
 *  so every squad starts with ground worth holding. */
export const FACES = [7, 14, 21] as const;
/** A face is a head taller than a fighter and too steep to shove up. The old
 *  hill climbed 4 m in all and nobody noticed it. This one climbs 10. */
export const FACE_RISE = 2.2;
export const FACE_WIDE = 2.8;
/** Ledges lean back into the mountain. When they leaned out, six in ten
 *  fighters ended up at the foot of it. Now it is about four. */
export const LEDGE_TILT = -0.06;
/** The ridge down the middle, where the border starts. Whoever has it shoves
 *  downhill to either side. */
export const RIDGE = 2.2;
export const RIDGE_WIDE = 5;
/** A gully on each side of the ridge. Its floor climbs evenly, so it is the
 *  way from one ledge to the next. 1 would leave no trace of the faces. */
export const GULLY = 0.9;
export const GULLY_AT = 9.5;
export const GULLY_WIDE = 2.6;
export const GULLY_EVEN = 0.75;
/** The ground climbs again near each home, so the last meters are the hardest
 *  and an early lead does not decide the match. */
export const HOME_RISE = 0.17;
export const HOME_RISE_FROM = 14;

// The match ---------------------------------------------------------------

export const STEP = 1 / 60;
/** About three minutes, as in docs/PROTOTYPE.md. */
export const MATCH_SECONDS = 180;
/** Four squads on foot, one for each ledge. The riders and the thrower come
 *  on top: 40 a side. */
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
/** Two squads that face each other shove each other back, not just apart.
 *  Without this, whoever slipped into a gap stayed there and the two lines
 *  turned into one crowd. 0 is billiard balls, 1 is two walls. */
export const LINE_KEEPING = 0.8;
/** Opponents grab each other's coats: sideways slip is resisted. */
export const GRAPPLE = 0.5;
/** Someone walking back squeezes past everybody. They are out of the war. */
export const WALKBACK_SOFT = 0.1;
/** A squad on the march gets past its friends, and so do two opponents who
 *  both want to be elsewhere. At 0.1 two people side by side still stop
 *  a third, and two thrower crews once stood nose to nose for three minutes. */
export const PASSING_SOFT = 0.01;
/** The most that two people press each other apart. A whole squad heaving
 *  comes to less, so it only counts for those who stood in the same spot. */
export const PACKED = 60;

// Legs --------------------------------------------------------------------

/** The most a fresh fighter's boots hold on level ground. */
export const LEGS = 6;
/** Pull of the slope. Less than real gravity, or uphill would be hopeless.
 *  On a rock face it takes most of what a fresh fighter has. */
export const SLOPE_PULL = 5.5;
/** Whoever is not being shoved has this much more grip than the slope needs.
 *  Without it tired squads slid down the faces on their own, everyone ended
 *  up at the foot and 40% of them in one knot. */
export const SURE_FOOTED = 1.3;
/** How fast legs answer. Short is snappy, long is heavy. */
export const LEG_LAG = 0.16;
/** What is left of the legs when stamina is gone. */
export const TIRED_LEGS = 0.3;

/** How much of the legs each order uses. Brace beats push for as long as the
 *  legs last and push beats hold. Walking into someone is weak. */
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
/** Nobody walks slower than this, or a tired pony on a rock face looks broken.
 *  Only with no opponents near: in a shove it paid to be exhausted. */
export const CRAWL = 0.4;

/** How fast a whole squad can wheel, in radians a second. Free to turn when
 *  nobody is in the way, slow when locked. Squads used to spin on the spot in
 *  a fight, and both lines dissolved into one heap. */
export const WHEEL = 2.5;
export const WHEEL_LOCKED = 0.35;
/** Meters a fighter may get ahead of their place before they wait. */
export const AHEAD = 0.5;

/**
 * Two squads of one country that shove in the same spot step apart, side by
 * side. They used to stand inside each other, and by the last minute a third
 * of everyone was in a knot of three squads or more.
 *
 * ROOM: meters between the middles of two squads. As far apart as they start,
 * so nobody has to move at first. PULL: how many meters aside they aim for
 * each meter missing. MOST: never more than this, or they stop shoving.
 * AS_TOLD: the last meters to a place somebody picked are walked as ordered,
 * or two squads sent to stand close together would never get there.
 *
 * It starts on the way in. When squads only stepped apart with opponents
 * within 8 m it was too late, and there were twice as many knots.
 */
export const ROOM = 6;
export const ROOM_PULL = 2.5;
export const ROOM_MOST = 3.5;
export const ROOM_AS_TOLD = 3;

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

// Starting over -----------------------------------------------------------

/** A squad with nobody left standing gathers this far behind the middle, on
 *  its own stretch of the slope, and not at the foot where it lost. Tried and
 *  dropped: running home with one of eight left. Losing became the quickest
 *  way to a fresh squad, and a plan beat a charge 17 to 11 and not 26 to 3. */
export const RALLY_X = 10;

// What they carry ---------------------------------------------------------

/**
 * Both countries carry the same four things, so neither can be told from a
 * real one by its weapons and neither has better ones. A hit costs balance
 * and never anything else: nobody in this game can be hurt, only insulted.
 *
 * reach: meters from body to body. every: seconds between blows. windup:
 * seconds the blow is seen coming. hit: balance lost, where 1 is a fall.
 * knock: speed given to an average fighter. cost: stamina for each blow.
 * legs: how well they shove, against bare hands.
 */
export const ARMS = {
  none: { reach: 0, every: 0, windup: 0, hit: 0, knock: 0, cost: 0, legs: 1 },
  /** Shoves best of all and hits nobody. */
  shield: { reach: 0, every: 0, windup: 0, hit: 0, knock: 0, cost: 0, legs: 1.08 },
  /** Many small pokes from out of reach. */
  pole: { reach: 2.5, every: 1.5, windup: 0.22, hit: 0.17, knock: 1.1, cost: 0.02, legs: 0.92 },
  /** One slow swing that takes two people with it. */
  mallet: { reach: 1.5, every: 2.6, windup: 0.6, hit: 0.4, knock: 1.8, cost: 0.045, legs: 0.92 },
  /** Reach is how far a stone goes. */
  sling: { reach: 13, every: 2.8, windup: 0.5, hit: 0.4, knock: 0.8, cost: 0.012, legs: 0.8 },
  /** All of it is in the gallop. Standing still it is a pony in a crowd. */
  pony: { reach: 0, every: 0, windup: 0, hit: 0, knock: 0, cost: 0, legs: 0.45 },
  /** The crew of the thrower. The machine has its own numbers below. */
  thrower: { reach: 0, every: 0, windup: 0, hit: 0, knock: 0, cost: 0, legs: 0.8 },
} as const;
/** From the bottom of the slope to the top, the same on both sides, so each
 *  kind starts opposite its own and finding a better match takes a move. */
export const RACK = ['shield', 'pole', 'mallet', 'sling', 'pony', 'thrower'] as const;
/** size: how many in the squad. radius and mass: how big a body, where a
 *  pony counts together with its rider. space: meters from one to the next, a little
 *  more than two bodies touching, so nobody pushes their own squad.
 *  speed: against somebody on foot. */
const ON_FOOT = { size: SQUAD_SIZE, radius: RADIUS, mass: 1, space: 0.92, speed: 1 } as const;
export const BUILD = {
  none: ON_FOOT, shield: ON_FOOT, pole: ON_FOOT, mallet: ON_FOOT, sling: ON_FOOT,
  pony: { size: 4, radius: 0.62, mass: 1.3, space: 1.45, speed: 2 },
  /** Four pull it, two by two, with the machine between them. */
  thrower: { size: 4, radius: RADIUS, mass: 1, space: 1.9, speed: 0.55 },
} as const;
/** Riders and the thrower wait behind the line, on the two middle ledges. */
export const REAR_X = 14.5;

/** Speed a pony loses per unit of grade, above a grade it does not mind.
 *  Ledges and gullies are under 0.5 and rock faces over 0.75, so ledges are
 *  for galloping, gullies are the way up and rock is for people. */
export const PONY_FINE = 0.4;
export const PONY_ROCK = 2.5;
export const PONY_LEAST = 0.15;
/** Closing speed from which a pony bowls people over, and how hard. The
 *  legs of a pony are weak in ARMS, because strong ones won against everyone,
 *  braced poles included, at a walk. */
export const GALLOP = 1.8;
export const TRAMPLE = 12;
/** What is left of it against a front that has dug in, and what comes back
 *  to the rider. Poles are what stops ponies. */
export const TRAMPLE_BRACED = 0.25;
export const THROWN_OFF = 10;
export const THROWN_OFF_POLE = 3;
/** Blows from a pole count this much more on a rider. */
export const POKED_OFF = 2.2;

/**
 * The thrower: a beam, a rope and four people who pull. It throws sacks of
 * gravel, slowly, at a spot everyone can see beforehand. Whoever walks on is
 * safe and whoever has dug in is not: that is what it is for.
 */
/** Seconds. At 7 the sacks decided the match and the squads did not. */
export const SACK_EVERY = 9;
export const SACK_FROM = 5;
export const SACK_REACH = 21;
export const SACK_SPEED = 11;
/** Meters around the spot in which people are bowled over, friends too. */
export const SACK_SIZE = 1.9;
export const SACK_SPREAD = 0.7;
/** At 0.75, and 1.5 times that for a braced one, digging in still won. */
export const SACK_HIT = 1.1;
export const SACK_KNOCK = 2.2;
/** Heels dug in, nowhere to go. */
export const SACK_BRACED = 2;
/** A friend in the way counts this many opponents when they take aim. */
export const SACK_FRIEND = 1.2;
/** Nobody loads a machine with opponents this close. */
export const SACK_CROWDED = 4;
/** Meters the crew may be from the machine and still work it. */
export const SACK_HANDS = 2;
export const DRAG_SPEED = 1.5;
/** Further than this from its crew it has been left behind. */
export const SACK_LEFT = 3.5;
/** What gets past a shield held toward the blow. A mallet does not care. */
export const PAST_SHIELD = { none: 1, shield: 1, pole: 0.35, mallet: 1.15, sling: 0.08, pony: 1, thrower: 1 } as const;
/** Dug-in fighters keep their feet better, from the front only. */
export const PAST_BRACE = 0.5;
/** How squarely they must face a blow to stop it. */
export const GUARD = 0.25;
/** A mallet also takes whoever stands this close to the first one it hits. */
export const SWEEP = 1.0;
/** What is left of a blow from someone with no breath left. When the spent hit
 *  as hard as the fresh, resting a squad was a waste of a squad. */
export const TIRED_BLOW = 0.3;
/** Blows come this much slower from people who are dug in. */
export const BRACED_BLOWS = 1.5;
/** Slingers with an opponent this close have other things to think about. */
export const SLING_CROWDED = 2.6;
/** Meters a stone may miss by, and how close it must land to count. */
export const SLING_SPREAD = 0.9;
export const STONE_SIZE = 0.75;
export const STONE_SPEED = 11;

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
/** Balance lost to opponents behind your back, per unit of push. Surrounded,
 *  the pushes cancel out, and the middle of the other crowd used to be the
 *  safest place on the hill. At 0.2 one fighter in four stood behind the
 *  other line for the whole match. */
export const BEHIND_TOPPLE = 0.5;
/** Push from behind, per unit of mass, that tells a fighter they are on the
 *  wrong side of the line. Then they make for their own. */
export const WRONG_SIDE = 0.5;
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
/** A little rested by the sulk. At 0.55 rolling down the hill was a better rest
 *  than resting. */
export const SULK_STAMINA = 0.35;
/** Nobody walks back for longer than this. */
export const WALKBACK_MAX_TIME = 30;

/** Step away from someone who leans on you hard enough and they fall flat. */
export const LEAN_TO_FALL = 0.5;
export const FACEPLANT_TIME = 1.8;
export const FALLBACK_METERS = 6;

// The border --------------------------------------------------------------

/** Speed of a post with one unopposed fighter on it. */
export const POST_RATE = 0.35;
export const POST_MAX_SPEED = 0.8;
/** Meters to an opposing squad within which whoever walks past moves no posts.
 *  They have to push, or stand there. Without this, walking into people and
 *  never pushing beat the best general 19 to 12: enough of them slipped
 *  through and took the border along. */
export const PASSING_BY = 5;
/** How far along the line one fighter reaches. */
export const POST_REACH = 1.3;
/** The tape between the posts pulls stragglers along. */
export const TAPE_PULL = 0.9;
/** The border never leaves the field. */
export const POST_KEEP = 3;
export const POST_LIMIT = FIELD_X - POST_KEEP;

// The valley --------------------------------------------------------------

/** About three times as wide and as deep as the mountain. */
export const VALLEY_X = 56;
export const VALLEY_Z = 84;
export const VALLEY_SECONDS = 600;
/** The whole map leans a little toward the viewer, or the far end hides. */
export const VALLEY_TILT = 0.07;
export const VALLEY_HOME = 0.08;
/** Height of the ground under the border in each pass, low to high. Whoever
 *  has the top shoves downhill. The high pass is as steep as people manage. */
export const PASS_RISE = [2, 3, 4.4] as const;
export const PASS_WIDE = 7;
/** Rock is higher than anybody can climb and low enough to see over. At 6 it
 *  hid half of the pass behind it. */
export const ROCK_RISE = 4;

/** Meters around the middle of a site in which people count, and how many it
 *  takes. A squad that walks past puts up nothing. */
export const HUT_NEAR = 4;
export const HUT_HANDS = 3;
/** Seconds to put a hut up and to take one down. */
export const HUT_UP = 12;
export const HUT_DOWN = 8;
/** The border goes round a hut this far on its other side, and for this many
 *  posts to each side of it. */
export const HUT_BEYOND = 2;
export const HUT_POSTS = 6;

/** Rest far from any tea, as a share of the real thing. Low enough that a
 *  squad without a road behind it is worn out after two fights. */
export const REST_POOR = 0.3;
/** Rest with a cup in hand, against rest on the mountain. At 1 the side that
 *  got no tea at all still won 8 matches of 24, and stopping for tea did not
 *  pay. Now it wins 4, and a stop takes seconds. */
export const TEA_REST = 2.5;
export const TEA_NEAR = 9;
export const CAMP_NEAR = 14;
/** One load is about one squad rested from empty to full. */
export const TEA_CUPS = 8;
export const TEA_FIRST = 1;
export const TEA_MOST = 4;

/** Seconds the keeper of a hut makes one load last, and how long the hut still
 *  stands without any. Huts used to stand for nothing: riders who stopped 93
 *  loads in one match lost it all the same. */
export const TEA_KEEPS = 90;
export const HUT_COLD = 30;

/** Enough for about five huts, or for three and a war. */
export const PORTERS = 4;
/** Seconds in camp between two trips. */
export const PORTER_REST = 8;
export const PORTER_SPEED = 1.7;
export const PORTER_EMPTY = 2.2;
export const PORTER_FLEES = 3.4;
/** An opponent this close and the tea is on the road. */
export const PORTER_SCARED = 3;

/** Posts reach further where the line is three times as long, or six squads
 *  could never move it. */
export const VALLEY_REACH = 3;
export const VALLEY_START = { foot: 41, rear: 47, gap: 6.5 } as const;
/** Steps between two looks at the way round. */
export const LOOK_EVERY = 15;
/** Meters from a corner at which it counts as reached. */
export const CORNER = 0.8;
/**
 * A squad with a long way to go and nobody near walks as a column. Sent off as
 * a wide line, the ends stood against the rock and held everybody back.
 */
/** Meters the column is wide: four on foot, two riders. */
export const MARCH_WIDTH = 4;
/** Meters still to go for that to be worth it, and to the nearest opponents
 *  for things to be quiet. MARCH_SURE on top to begin with, so that nobody
 *  changes their mind twice. */
export const MARCH_FROM = 5;
export const QUIET = 9;
export const MARCH_SURE = 3;

// Television ---------------------------------------------------------------

/** Seconds the crew stays in one place, how wide the frame is and how far from
 *  either end of the border it keeps. Long enough to walk a squad there. */
export const AIR_TIME = 24;
export const AIR_WIDE = 5;
/** In the valley it films a whole pass, and squads have further to walk. */
export const AIR_TIME_VALLEY = 45;
export const AIR_WIDE_VALLEY = 11;
export const AIR_EDGE = 4;
/** The next place is at least this share of the border away. */
export const AIR_ELSEWHERE = 0.25;
/** What one fall in the frame is worth to the side that fell, and to the side
 *  that did it. A favor costs 1. */
export const SYMPATHY = 0.08;
export const GLORY = 0.02;
/** A country in trouble is better television: for every meter it is behind, its
 *  falls are worth this much more, up to so many meters. */
export const PITY = 0.6;
export const PITY_MOST = 6;
/** Nobody saves up more than this, so nobody saves them all for the end. */
export const FAVORS_KEPT = 2;
/** Breath from an emergency tea. */
export const FAVOR_TEA = 0.45;
/** How much faster everyone comes back to a marching band, how fresh they are
 *  and for how many seconds it plays. */
export const BAND_TROT = 2;
export const BAND_STAMINA = 0.8;
export const BAND_PLAYS = 10;
/** Seconds of holiday, and how much better a rest it is than an ordinary one:
 *  for whoever asked, who has packed a chair, and for the other side. When it
 *  was the same for both, asking for one was worth nothing. */
export const HOLIDAY = 9;
export const HOLIDAY_REST = 3;
export const HOLIDAY_SURPRISE = 1;
/** Seconds before the end after which nobody gets one. The clock stops for it. */
export const NO_HOLIDAY = 15;

// The lake -----------------------------------------------------------------

/** Meters from the middle to the shore, and how steeply the shore climbs.
 *  Squads start just above it, so every charge ends on the ice. */
export const SHORE_AT = 7.5;
export const SHORE_RISE = 0.27;
/** The ice ends this far from the near end and from the cliff at the far end. */
export const ICE_FROM = 3.5;
export const ICE_TO = 23.5;
export const CLIFF_RISE = 0.5;
/** The island: the one place in the middle where boots hold. Room for about a
 *  squad and a half, which is the point of it. */
export const ISLE_AT = 13.5;
export const ISLE = 1.5;
export const ISLE_WIDE = 2.9;
/** What legs are worth on ice, and how much of the ground's drag is left for
 *  somebody who slides across it. */
export const ICE_GRIP = 0.45;
export const ICE_DRAG = 0.35;

// The meadow ---------------------------------------------------------------

/** The lessons are on a slope that forgives. */
export const MEADOW_TILT = 0.1;
export const MEADOW_RIDGE = 0.8;
export const MEADOW_HOME = 0.09;
