# The shoving match

Built on 2026-12-24. Weapons and touch were added the same day, after Santtu saw the first version. What was changed and measured is at the end.

The first thing to build. Everything here is a proposal to start from. Change what does not play well and write down why.

## The question it answers

Is it fun, and funny, to push a line of people up a hill? If it is not, no economy will save it.

## What is in it

- One slope, one border line, two groups of about 30 fighters each.
- You command one side with a mouse: select, move, and a few orders such as push, hold, brace and fall back.
- The computer commands the other side, by the same rules.
- Shoving is physical. Weight, footing, slope and how many stand behind you decide who gives way.
- Fighters tire, faster uphill. A tired one gets shoved over, rolls down, sulks, and walks back.
- The border moves with the crowd, and everyone can see it move.
- A match lasts about three minutes and ends with the meters gained and what they cost.

## What is not in it

Economy, buildings, ages, a campaign, menus, a second map, multiplayer, sound beyond a few effects.

## Look

Readable first: from the commanding view it must be clear who is winning, who is tired and where the line is. Then funny: the shove, the topple and the roll are where the animation effort goes. The two sides differ in shape as well as color.

## Checked by machine, before Santtu plays

- Two equal scripted sides on flat ground win about equally often. Uphill is harder than downhill.
- A side with a simple plan beats one that only charges, or there is no strategy in it.
- Every match ends. Nobody gets stuck, leaves the map or falls through the hill.
- Frame time with every fighter in one heap, with the machine it was measured on.
- Pictures of the start, the clash, a topple, a roll and the end, looked at by whoever built it.

## Asked of Santtu

1. Does the shoving feel heavy?
2. Did you ever change your plan because of the slope?
3. Did you laugh, and at what?
4. Do you want another go?

To try: send every squad straight ahead first. In the next match, start each squad one stretch further up the hill.

### What Santtu said

- 2026-12-24: "Happy so far, but keep building. The proto is still pretty dang rough." Looking good. Weapons and different kinds of soldiers should be in it, not only shoving. The four questions are not answered yet.
- 2026-12-24, later: "Fix the squads knotting together at the end." And: it should turn out well, it has to be fun, challenging, fair and balanced, and the maps should be more hilly and mountainous.

## What was built, 2026-12-24

Four squads of eight on each side, which is 32. Orders are push, hold, brace and fall back, plus walking and drawing the line a squad stands on. Nothing in the rules counts ranks: each fighter is a body with legs of limited strength, and a push travels through the crowd.

### Who carries what

Both countries have the same four squads, from the bottom of the slope to the top.

| Squad | Does | Beats | Loses to |
|---|---|---|---|
| Shields, woven cane | Shoves best, hits nobody | Poles, stones | Mallets |
| Poles, long bamboo | Pokes from out of reach and spoils swings | Mallets | Shields |
| Mallets, big padded heads | One slow swing, takes two people | Shields | Poles |
| Slings | Throws stones up to 13 m | Anyone slow without a shield, from afar | Anyone who gets close |

A hit costs balance and nothing else. Whoever runs out of balance rolls down the hill, sulks and walks back. In 24 meetings of one squad against one, the loser of each pairing in the triangle fell about 14 times and the winner 1 to 3 times.

What orders do, with bare hands: push beats hold, brace beats push, fresh beats tired, deep beats wide, downhill beats uphill, and stepping back from a hard push drops the pushers on their faces.

### Changed from the plan, and why

- **The border runs up the slope, not across it.** Across, one country would always be uphill. Now both sides fight for the same high ground, and whoever falls rolls toward the player.
- **The border starts on a low spur,** and the ground climbs again near each home, so an early lead can still be lost.
- **Four squads, not single fighters.** Choosing between 32 people is work.
- **Shoving is slow and comes in heaves.** At walking speed the loser slid away like furniture.
- **Lines hold.** Squads used to spin and soak into each other. A squad now wheels slowly when locked, opponents shove each other straight back, and being caught behind the wrong line costs balance.
- **Squads make room for each other.** Two squads that shove in the same spot now step apart, side by side, and start doing it on the way in. Before, they stood inside each other. Whoever ends up behind the wrong line heads back to their own.
- **The computer does not double up.** If one squad has an opponent in hand, the next one walks the border forward somewhere else.
- **The slope is gentler,** 0.17 and not 0.27. Every fight slid to the foot of the hill and stayed there.
- **Falling is not a rest.** Rolling down used to refill more breath than resting did.
- **The other side changes generals.** Win, and the next one has read the manual: he plays the scripted plan. Lose to him twice and the first one is back. This is the difficulty setting, without a menu.
- **Added, small:** contour lines, generals in armchairs, a television crew and one line of news at a time. They change nothing in the match.

Tried and dropped: a squad with one person left ran home and took no orders. Losing became the quickest way to a fresh squad, and the plan's lead over a charge shrank from 26 to 3 to 17 to 11. Also tried and dropped: tired people falling over more easily. It took the value out of planning and did not loosen the crowd. And a pause for breath when both sides of a fight were tired: all the squads came back at the same moment and made a bigger crowd.

### Measured

Meters are the average along the border. Every row is 40 matches, from `npm run balance 40 "" 7000`. Matches within half a meter are draws and make up the difference.

| Left against right | Ground | Left wins | Right wins | Average gain |
|---|---|---|---|---|
| Charge against charge | flat | 19 | 17 | -0.4 m |
| Charge against charge | hill | 15 | 22 | -0.9 m |
| Charge uphill against charge downhill | ramp | 0 | 40 | -14.8 m |
| Plan against charge | flat | 31 | 7 | 4.5 m |
| Charge against plan | flat | 3 | 35 | -4.8 m |
| Plan against charge | hill | 39 | 0 | 8.6 m |
| Charge against plan | hill | 2 | 37 | -7.4 m |
| Computer against charge | hill | 31 | 8 | 4.3 m |
| Charge against computer | hill | 9 | 29 | -3.0 m |
| Plan against computer | hill | 38 | 2 | 8.1 m |
| Computer against plan | hill | 0 | 40 | -9.2 m |

- **Knots.** Share of everyone standing who is tangled up in a knot of three squads or more, in the last minute, in 12 matches against the computer: a plan 35% before and 5% now, another computer 27% and 4%, a charge 24% and 14%. A test keeps it under 18%.
- **Neither country is favored.** The plan against itself on the hill: 236 to 256 in 520 matches, which is within luck. An earlier version was not fair, 99 to 134, because a mallet's second victim was the first one in a list.
- **The scripted plan:** walk everyone to the crest one stretch further up, so that shields meet poles, poles meet mallets and mallets meet slingers. Then give every squad an opponent of its own, dig in until that one is clearly more tired and shove. Patience is the biggest part: without it the plan beat a charge 118 to 72 on flat ground, with it 163 to 23. The second general plays this plan.
- Tests watch every fighter on every step of whole matches: nobody gets stuck, leaves the field or stays down too long, and every match ends on time.
- With all 64 fighters in one heap, the rules take 0.03 ms a frame and the poses and page 0.18 ms, on a 4-core Intel Xeon server at 1920 x 1080. That picture is 72 draw calls and 408,000 triangles.
- A script played the built file with a real mouse and keyboard, and with touch on a screen of 844 x 390, in Chromium: every order arrives, replaying leaves nothing behind and the page never touches the network.
- Pictures of the start, the clash, a topple, a roll, a sulk, a faceplant and the end were looked at, one without color, and one at phone size.

### Not checked

- **A person playing.** The computer was tuned against scripts, so it may be too easy or too hard. The second general is much better than the first and may be a wall.
- **A real phone or tablet.** Fingers and frame rate are only tried on an imitation.
- **Frame rate on a real graphics card.** The machine that measured has none. Press F in the game to see the real number.
- **Sound.** Nobody has heard it, the new blows and stones included.
- **Firefox, Safari, Windows and Mac.** Only Chromium on Linux was tried.
- **Motion at full speed.** The animation was looked at frame by frame, not watched.
