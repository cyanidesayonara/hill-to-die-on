import type { Act, Name } from '../view/cast.ts';
import type { SetName } from '../view/sets.ts';

/**
 * The story, as data. Every line and name in it is a proposal. The rules, which
 * test/story.test.ts checks: both countries say equally much, whoever speaks
 * first takes turns, and the joke is on a ministry, a general or a studio.
 */
export interface Beat {
  /** Another place. Everybody in it is given in put. */
  set?: SetName;
  put?: Partial<Record<Name, readonly [x: number, z: number, yaw: number]>>;
  /** Cuts to a camera of that place. Without one it stays. */
  cam?: string;
  who?: Name;
  say?: string;
  act?: Partial<Record<Name, Act>>;
  /** From 1, furious, to -1, sorry. */
  mood?: Partial<Record<Name, number>>;
  go?: Partial<Record<Name, readonly [x: number, z: number, yaw: number]>>;
  sound?: 'stamp' | 'phone' | 'bell' | 'crash' | 'whistle' | 'jingle' | 'munch' | 'plop';
  /** Something for the stage hands, see cutscene.ts. */
  prop?: 'pebble-gone' | 'pebble-lands' | 'treaty-eaten' | 'phones';
  /** Seconds, for a beat in which nobody speaks. */
  for?: number;
}
export interface Scene { title: string; tune: 'waltz' | 'march' | 'quiet' | 'news'; beats: readonly Beat[] }

/** What the pony is by now. It started out carrying tea. */
export const RANKS = ['no rank', 'a corporal', 'a captain', 'a colonel', 'a general', 'a field marshal', 'Minister for Peace', 'head of both states'] as const;

/** Chairs on either side of the border. */
const CHAIRS = { general0: [-3.33, -1.1, 0.75], general1: [3.33, -1.1, -0.75] } as const;
const DESKS = { minister0: [-3.1, 0.05, 0.1], minister1: [3.1, 0.05, -0.1] } as const;
const NEWS = { reporter: [0, 0.35, 0] } as const;

export const SCENES: readonly Scene[] = [
  {
    title: 'A Pebble', tune: 'news',
    beats: [
      { set: 'studio', put: NEWS, cam: 'desk', sound: 'jingle', for: 1.6 },
      { who: 'reporter', say: 'Good evening. A pebble has been found on the border.', act: { reporter: 'nod' } },
      { cam: 'close', who: 'reporter', say: 'It is gray. It lies exactly on the line. We will stay with it all night.' },
      { set: 'offices', put: DESKS, cam: 'closeLeft', who: 'minister0', say: 'That pebble has been ours for a thousand years, since this morning.', act: { minister0: 'slam', minister1: 'stamp' }, mood: { minister0: 1, minister1: 1 }, sound: 'stamp' },
      { cam: 'closeRight', who: 'minister1', say: 'It is on every map we own. We are drawing the maps now.', act: { minister1: 'slam' } },
      { cam: 'both', for: 1.8, act: { minister0: 'stamp', minister1: 'stamp' }, sound: 'phone', prop: 'phones' },
      { set: 'border', put: CHAIRS, act: { general0: 'sit', general1: 'sit' }, cam: 'pebble', for: 2 },
      { cam: 'right', who: 'general1', say: 'I was promised a mountain. This is a small stone.', mood: { general1: 1 } },
      { cam: 'left', who: 'general0', say: 'He has sent for shields. So I will need shields, purely so that he can see them.', act: { general0: 'point' }, mood: { general0: 1 } },
      { set: 'border', put: { ...CHAIRS, porter: [-1.0, 2.5, 0.35], pony: [1.5, 2.3, -0.6] }, act: { general0: 'sit', general1: 'sit', porter: 'shrug', pony: 'chew' }, cam: 'middle', who: 'porter', say: 'I carry tea to both camps. So far nobody has asked.' },
      { who: 'porter', say: 'They have given you eight people and some padding, commander. Come, I will show you how it goes.', act: { porter: 'wave' } },
    ],
  },
  {
    title: 'Everybody Brings a Friend', tune: 'march',
    beats: [
      { set: 'studio', put: NEWS, cam: 'side', sound: 'jingle', who: 'reporter', say: 'Both governments report a victory. The pebble reports nothing.' },
      { set: 'border', put: { ...CHAIRS, minister0: [-1.7, 0.4, 1.2], minister1: [1.7, 0.4, -1.2] }, act: { general0: 'sit', general1: 'sit' }, cam: 'wide', who: 'minister0', say: 'You brought poles. We are shocked. We have ordered more poles.', mood: { minister0: 1, minister1: 0.6 } },
      { cam: 'right', who: 'minister1', say: 'You brought mallets. Ours are for the tents.', act: { minister1: 'point' } },
      { cam: 'left', who: 'general0', say: 'Our tents are also under attack.', act: { general0: 'sip' } },
      { cam: 'right', who: 'general1', say: 'Then we agree. It is about the tents.', act: { general1: 'sip' } },
      { set: 'border', put: { porter: [-0.9, 2.4, 0.35], pony: [1.5, 2.1, -0.6] }, act: { pony: 'chew' }, cam: 'middle', who: 'porter', say: 'Shields shrug at poles. Poles keep mallets off. Mallets go round shields. Everybody is afraid of somebody.', sound: 'munch' },
      { who: 'porter', say: 'The pony has been made a corporal, for standing still under fire. It was asleep.', act: { porter: 'shrug', pony: 'nod' }, sound: 'bell' },
    ],
  },
  {
    title: 'Stones Are Not Weapons', tune: 'waltz',
    beats: [
      { set: 'studio', put: NEWS, cam: 'close', sound: 'jingle', who: 'reporter', say: 'The pebble has been moved up the mountain for its own safety. Two armies have gone along to keep it calm.' },
      { set: 'border', put: { general0: [-1.9, 0.9, 1.0], general1: [1.9, 0.9, -1.0], pony: [3.9, 2.0, -1.9] }, cam: 'low', who: 'general1', say: 'You are throwing stones!', act: { general1: 'point' }, mood: { general1: 1 } },
      { cam: 'left', who: 'general0', say: 'Those are not stones. That is my country, which I am returning to you by air.', act: { general0: 'shrug' } },
      { cam: 'right', who: 'general1', say: 'Then I return it. With interest.', act: { general1: 'slam' } },
      { cam: 'left', who: 'general0', say: 'I also have ponies. They are for the parade.', act: { general0: 'nod' }, mood: { general0: 0.5 } },
      { cam: 'middle', go: { pony: [0, 2.5, 0] }, who: 'general1', say: 'Is that one a captain? It did not salute.', act: { general1: 'no' } },
      { who: 'general0', say: 'Then we had better go first.' },
      { act: { general0: 'salute', general1: 'salute', pony: 'chew' }, for: 2.2, sound: 'munch' },
    ],
  },
  {
    title: 'It Is Agricultural', tune: 'march',
    beats: [
      { set: 'offices', put: DESKS, cam: 'closeRight', who: 'minister1', say: 'It is not a weapon. It is farm equipment. It sows gravel.', act: { minister1: 'stamp' }, sound: 'stamp' },
      { cam: 'closeLeft', who: 'minister0', say: 'Ours is a chair. For throwing sacks. Sitting down.', act: { minister0: 'stamp' }, sound: 'stamp' },
      { cam: 'both', sound: 'crash', act: { minister0: 'hop', minister1: 'hop' }, for: 1.4 },
      { cam: 'left', who: 'minister0', say: 'What was that?', mood: { minister0: -1, minister1: -1 } },
      { cam: 'right', who: 'minister1', say: 'The harvest.', act: { minister1: 'sip' } },
      { set: 'border', put: { porter: [-1.1, 2.4, 0.35], pony: [1.3, 2.2, -0.5] }, cam: 'middle', who: 'porter', say: 'If you see a red ring on the ground, leave it. That is where the harvest lands.', act: { porter: 'point', pony: 'chew' } },
      { who: 'porter', say: 'The pony pulled the machine up here. It is a colonel now. It has asked for less.', act: { porter: 'shrug' }, sound: 'bell' },
    ],
  },
  {
    title: 'A Temporary Hut', tune: 'quiet',
    beats: [
      { set: 'studio', put: NEWS, cam: 'desk', sound: 'jingle', who: 'reporter', say: 'The mountain is full. Both armies have found a valley next to it that nobody wanted until today.' },
      { set: 'border', put: { minister0: [-1.8, 0.6, 1.1], minister1: [1.8, 0.6, -1.1], porter: [-4.2, 2.9, 1.2] }, cam: 'wide', who: 'minister0', say: 'That is a hut.', act: { minister0: 'point' }, mood: { minister0: 1 } },
      { cam: 'right', who: 'minister1', say: 'It is a temporary hut. And that behind you?', act: { minister1: 'point' } },
      { cam: 'left', who: 'minister0', say: 'Temporary. It has a temporary post office.', act: { minister0: 'shrug' }, mood: { minister0: 0 } },
      { cam: 'right', who: 'minister1', say: 'Then we have always been neighbors.', act: { minister1: 'bow' } },
      { cam: 'middle', go: { porter: [0, 2.6, 0] }, for: 1.6 },
      { who: 'porter', say: 'Put up a hut and the border goes round it. I bring the tea, if the road is clear. No tea, no rest. No rest, no border.' },
      { set: 'border', put: { pony: [0, 2.1, 0], general0: [-2.4, 0.9, 0.9], general1: [2.4, 0.9, -0.9] }, cam: 'middle', act: { general0: 'salute', general1: 'salute', pony: 'chew' }, for: 2.2, sound: 'munch' },
      { who: 'general1', say: 'Since when does it have more stars than us?', mood: { general0: -1, general1: -1 } },
      { who: 'general0', say: 'Since breakfast.', sound: 'bell' },
    ],
  },
  {
    title: 'Live from the Ice', tune: 'news',
    beats: [
      { set: 'studio', put: NEWS, cam: 'desk', sound: 'jingle', who: 'reporter', say: 'Welcome back! More people watched this war than the final of anything.', act: { reporter: 'cheer' } },
      { cam: 'close', who: 'reporter', say: 'Our viewers like it best when somebody falls over. So tonight we are live from a frozen lake.' },
      { set: 'offices', put: DESKS, cam: 'closeRight', who: 'minister1', say: 'Did you see our man fall? Terrible. Send tea. Can he do it again?', act: { minister1: 'cheer' }, mood: { minister1: -1 } },
      { cam: 'closeLeft', who: 'minister0', say: 'Ours fell further. Send them a marching band. Closer to the camera!', act: { minister0: 'slam' }, mood: { minister0: -1 } },
      { cam: 'both', act: { minister0: 'wave', minister1: 'wave' }, for: 1.6, sound: 'phone', prop: 'phones' },
      { set: 'border', put: { porter: [-1.0, 2.4, 0.35], pony: [1.4, 2.2, -0.5] }, cam: 'middle', who: 'porter', say: 'Fall where the camera is, and the ministry is sorry for you. When it is sorry enough, it does you a favor.' },
      { who: 'porter', say: 'Fight in the picture, commander. Even losing pays there. The field marshal has its own show.', act: { porter: 'point', pony: 'nod' }, sound: 'bell' },
    ],
  },
  {
    title: 'The Summit', tune: 'quiet',
    beats: [
      { set: 'table', put: { minister0: [-2.7, -1.15, 0.25], minister1: [2.7, -1.15, -0.25], general0: [-4.4, -1.2, 0.6], general1: [4.4, -1.2, -0.6], pony: [0, -2.4, 0] }, cam: 'wide', sound: 'bell', for: 2 },
      { cam: 'right', who: 'minister1', say: 'Peace talks, day nine. We have agreed on the shape of the table.', act: { minister1: 'nod' } },
      { cam: 'left', who: 'minister0', say: 'Under protest. Your half is as long as ours.', act: { minister0: 'slam' }, mood: { minister0: 1 } },
      { cam: 'treaty', who: 'minister1', say: 'Here is the treaty. The border goes back to where it was.' },
      { cam: 'left', who: 'minister0', say: 'And the pebble?', mood: { minister0: 0 } },
      { cam: 'middle', go: { pony: [0, -1.15, 0] }, for: 1.8 },
      { cam: 'middle', act: { pony: 'chew', minister0: 'hop', minister1: 'hop' }, prop: 'treaty-eaten', sound: 'munch', for: 2 },
      { cam: 'right', who: 'general1', say: 'Your pony ate the peace!', act: { general1: 'point' }, mood: { general1: 1 } },
      { cam: 'left', who: 'general0', say: 'MY pony? It is wearing your medals!', act: { general0: 'point' }, mood: { general0: 1 } },
      { cam: 'wide', act: { general0: 'slam', general1: 'slam', minister0: 'point', minister1: 'point', pony: 'chew' }, sound: 'whistle', for: 2 },
    ],
  },
  {
    title: 'Exactly Where It Was', tune: 'waltz',
    beats: [
      { set: 'studio', put: NEWS, cam: 'desk', sound: 'jingle', who: 'reporter', say: 'It is over. After seven battles the border is exactly where it was. Both countries have won.' },
      { set: 'border', put: { minister0: [-1.5, 0.7, 1.2], minister1: [1.5, 0.7, -1.2], general0: [-3.1, 0.2, 0.8], general1: [3.1, 0.2, -0.8], porter: [-4.6, 2.6, 1.4], pony: [4.5, 2.8, -1.2] }, prop: 'pebble-gone', cam: 'wide', act: { minister0: 'cheer', minister1: 'cheer', general0: 'wave', general1: 'wave' }, sound: 'bell', for: 2.6 },
      { cam: 'left', who: 'minister0', say: 'A victory for us.', act: { minister0: 'bow' } },
      { cam: 'right', who: 'minister1', say: 'And for us. What a coincidence.', act: { minister1: 'bow' } },
      { cam: 'left', who: 'general0', say: 'May I ask what it was about?', act: { general0: 'shrug' }, mood: { general0: -0.5 } },
      { cam: 'right', who: 'general1', say: 'A pebble. It was... it was right here.', act: { general1: 'shrug' }, mood: { general1: -0.5 } },
      { cam: 'middle', go: { pony: [0.9, 2.6, -0.4], porter: [-0.8, 2.7, 0.4] }, for: 2.4 },
      { who: 'porter', say: 'The pony had something in its shoe the whole time.', act: { porter: 'point', pony: 'hop' } },
      { cam: 'pebble', prop: 'pebble-lands', sound: 'plop', for: 2.2 },
      { cam: 'low', act: { general0: 'point', general1: 'point', minister0: 'point', minister1: 'point', pony: 'chew' }, mood: { general0: 1, general1: 1, minister0: 1, minister1: 1 }, who: 'reporter', say: 'We interrupt the peace for some breaking news.', sound: 'phone' },
    ],
  },
];

/** Who talks, for the subtitles. */
export const CALLED: Record<Name, string> = {
  general0: 'The Round General', general1: 'The Square General', minister0: 'The Round Minister', minister1: 'The Square Minister',
  reporter: 'Television', porter: 'The Porter', pony: 'The Pony',
};
