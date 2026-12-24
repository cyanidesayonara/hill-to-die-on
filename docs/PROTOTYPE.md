# The shoving match

Built on 2026-12-24 and waiting for Santtu to play it. What was changed from the plan and what was measured is at the end.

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

To try, a minute each: be on the crest first, be late to the crest, then fall back just as they push hardest.

His answers go here with the date. Then: go on, change it or stop.

## What was built, 2026-12-24

Four squads of eight on each side, which is 32. Orders are push, hold, brace and fall back, plus walking and drawing the line a squad stands on. Nothing in the rules counts ranks: each fighter is a body with legs of limited strength, and a push travels through the crowd.

What beats what, with one squad against one:

| | Result |
|---|---|
| Push against hold | Push. The other side slides back and falls over |
| Push against brace | Brace. The front rank of the pushers is down within ten seconds |
| Fresh against tired | Fresh |
| Two wide and four deep against four wide and two deep | Deep |
| Uphill against downhill | Downhill |
| Fall back in front of a hard push | The pushers fall on their faces |

### Changed from the plan, and why

- **The border runs up the slope, not across it.** Across, one country would always be uphill, so either the match is unfair or the hill has to be faked. Now both sides stand side by side on the same slope, the fight is for the high ground, and whoever falls rolls toward the player.
- **The border starts on a low spur.** Whoever gets to the crest shoves downhill. Near each home the ground climbs again, so an early lead can still be lost. This is where "push a line of people up a hill" happens.
- **Four squads, not single fighters.** Choosing between 32 people is work. Four squads leave room for a reserve.
- **Shoving is slow and comes in heaves.** At walking speed the loser slid away like furniture.
- **Being squeezed or driven back costs balance.** Without that, equal lines leaned on each other all match and nobody fell.
- **Falling costs 6 to 10 seconds of sulking plus the walk.** With less, charging blindly was as good as thinking.
- **Added, small:** contour lines on the ground, a general in an armchair on each side, a television crew and one line of news at a time. They stand outside the field and change nothing in the match.

### Measured

Meters are the average along the border. Every row is 40 matches on the final numbers, from `npm run balance 40 "" 7000`. Matches within half a meter are draws and make up the difference.

| Left against right | Ground | Left wins | Right wins | Average gain |
|---|---|---|---|---|
| Charge against charge | flat | 18 | 12 | 0.4 m |
| Plan against plan | flat | 18 | 19 | 0.2 m |
| Charge against charge | hill | 21 | 17 | -0.1 m |
| Charge uphill against charge downhill | ramp | 0 | 40 | -16.9 m |
| Plan against charge | flat | 31 | 5 | 1.5 m |
| Plan against charge | hill | 30 | 9 | 3.4 m |
| Charge against the computer | hill | 1 | 39 | -5.4 m |
| Plan against the computer | hill | 36 | 2 | 5.9 m |

- The scripted plan is: get to the crest first, dig in, shove when they are the more tired ones and step back to breathe.
- Tests watch every fighter on every step of whole matches: nobody gets stuck, leaves the field or stays down too long, and every match ends on time.
- With all 64 fighters in one heap, the rules take 0.02 ms a frame and the poses and page 0.15 ms, on a 4-core Intel Xeon server at 1920 x 1080. That picture is 55 draw calls and 376,000 triangles. With 512 fighters the two numbers are 0.19 and 0.79 ms.
- A script played the built file with a real mouse and keyboard in Chromium: every order arrives, replaying leaves nothing behind and the page never touches the network.
- Pictures of the start, the clash, a topple, a roll, a sulk, a faceplant and the end were looked at, and one without color.

### Not checked

- **Frame rate on a real graphics card.** The machine that measured has none and drew in software, at 0.2 seconds a picture. Press F in the game to see the real number.
- **Sound.** Nobody has heard it. It is only known to run without errors.
- **A person playing.** The computer opponent was tuned against scripts, so it may be too easy or too hard.
- **Firefox, Safari, Windows and Mac.** Only Chromium on Linux was tried.
- **A trackpad.** The right-button drag probably needs a mouse.
- **Motion at full speed.** The animation was looked at frame by frame, not watched.
