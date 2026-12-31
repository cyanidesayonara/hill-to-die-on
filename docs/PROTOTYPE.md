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

Economy, buildings, ages, a campaign, menus, a second map, multiplayer, sound beyond a few effects. The second map, with its huts and its tea, came later and has its own page: `docs/VALLEY.md`.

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

To try: send every squad straight ahead first. In the next match, walk each squad to the ridge along its own ledge, send the riders at slings or mallets, keep poles for their riders and step out of every red ring.

### What Santtu said

- 2026-12-24: "Happy so far, but keep building. The proto is still pretty dang rough." Looking good. Weapons and different kinds of soldiers should be in it, not only shoving. The four questions are not answered yet.
- 2026-12-24, later: "Fix the squads knotting together at the end." And: it should turn out well, it has to be fun, challenging, fair and balanced, and the maps should be more hilly and mountainous.

## What was built, 2026-12-24

Four squads of eight on foot on each side, four riders and a crew of four, which is 40. Orders are push, hold, brace and fall back, plus walking and drawing the line a squad stands on. Nothing in the rules counts ranks: each fighter is a body with legs of limited strength, and a push travels through the crowd.

### Who carries what

Both countries have the same six squads. The first four stand in line, from the bottom of the slope to the top. Riders and the thrower wait behind them.

| Squad | Does | Beats | Loses to |
|---|---|---|---|
| Shields, woven cane | Shoves best, hits nobody | Poles, stones | Mallets |
| Poles, long bamboo | Pokes from out of reach and spoils swings | Mallets | Shields |
| Mallets, big padded heads | One slow swing, takes two people | Shields | Poles |
| Slings | Throws stones up to 13 m | Anyone slow without a shield, from afar | Anyone who gets close |
| Riders, on ponies | Twice as fast on a ledge, no use on rock. Bowl people over on arrival, then get stuck in the crowd | Slings, the thrower, shields and mallets that are not ready | Poles |
| The thrower, a beam and four people who pull | Throws a sack of gravel every 9 seconds, up to 21 m. A red ring shows where it comes down | Whoever has dug in | Riders, anyone within 4 m and whoever steps aside |

A hit costs balance and nothing else. Whoever runs out of balance rolls down the hill, sulks and walks back. In 24 meetings of one squad against one, the loser of each pairing in the triangle fell about 14 times and the winner 1 to 3 times. When riders arrive, about five people on foot fall in the first four seconds and no riders or one. Against poles it is three riders and nobody else.

What orders do, with bare hands: push beats hold, brace beats push, fresh beats tired, deep beats wide, downhill beats uphill, and stepping back from a hard push drops the pushers on their faces.

### Changed from the plan, and why

- **The border runs up the slope, not across it.** Across, one country would always be uphill. Now both sides fight for the same high ground, and whoever falls rolls toward the player.
- **The hill is a mountain now.** It climbs 10 m and not 4: four ledges, one for each squad, with rock faces between them that are too steep to shove up. The border starts on a ridge down the middle, and a gully on each side is the easy way from ledge to ledge. Rock is gray and ledges are green, so the ground can be read from above.
- **An early lead can still be lost.** The ground climbs again near each home.
- **Four squads, not single fighters.** Choosing between 32 people is work.
- **Shoving is slow and comes in heaves.** At walking speed the loser slid away like furniture.
- **Lines hold.** Squads used to spin and soak into each other. A squad now wheels slowly when locked, opponents shove each other straight back, and being caught behind the wrong line costs balance.
- **Squads make room for each other.** Two squads that shove in the same spot now step apart, side by side, and start doing it on the way in. Before, they stood inside each other. Whoever ends up behind the wrong line heads back to their own.
- **The computer does not double up.** If one squad has an opponent in hand, the next one walks the border forward somewhere else.
- **Nobody slides without help.** On the first steep hill, 0.27 everywhere, every fight slid to the foot and stayed there, and it was made gentler. The mountain is steeper than that, and it works because whoever is not being shoved keeps their footing and because the ledges lean back.
- **Falling is not a rest.** Rolling down used to refill more breath than resting did.
- **Riders and a thrower came on top of the four squads.** They are what the scripts needed to have more than one good idea. Nothing ever happens to a pony: when its rider falls off, it stops for grass until he is back. A crew that is chased off walks back to its machine before it does anything else.
- **Patience is not the answer to everything any more.** Digging in until they tire and then shoving used to beat the same plan without it 29 to 0. Sacks are twice as hard on whoever has dug in, and now it is 27 to 28. What decides is looking up: a plan that steps out of the red rings beats one that does not 39 to 1.
- **Four generals, each better than the last.** The first only knows how to charge, and keeps his riders for the parade. Beat him and the next one comes: one who thinks but ignores what squads carry, one who plays the scripted plan slowly, without patience and without looking up, and one who plays all of it. Lose twice and the one before is back. This is the difficulty setting, without a menu. It was two generals, but on the mountain the first beat a charge 39 to 1, which is no welcome for someone new, and the second beat the first 40 to 0.
- **Walking past people moves no posts.** Never pushing, and only ever sending everybody to a spot behind the other side, beat the best general 19 to 12. Most of them fell, but falling costs no gravel, and those who slipped through took the border along. Within 5 meters of an opposing squad a post now only moves for people who push or stand. The same trick now loses 2 to 18.
- **Added later, small:** the clock is a pause button, and in a pause you can look around and give orders. The game remembers which general you have reached on each map. On a slow device it gives up sharpness and then shadows by itself, and takes them back if that did not help.
- **Added, small:** contour lines, generals in armchairs, a television crew and one line of news at a time. They changed nothing in the match until television started to give favors, see `docs/STORY.md`.

Tried and dropped, with the riders: riding round the end of the line along the gullies to come from behind. It took so long that riders who stood still all match did as well. Riders that were heavy instead of fast, too: four of them won against everybody, braced poles included, and the gallop did not matter.

Tried and dropped, before: a squad with one person left ran home and took no orders. Losing became the quickest way to a fresh squad, and the plan's lead over a charge shrank from 26 to 3 to 17 to 11. Also tried and dropped: people getting up sooner the closer the border came to their own kitchen, so that a match stays open for longer. On the mountain it hardly helped, and in the valley it made the first half worth nothing. Also tired people falling over more easily. It took the value out of planning and did not loosen the crowd. And a pause for breath when both sides of a fight were tired: all the squads came back at the same moment and made a bigger crowd.

### Measured

Meters are the average along the border. Every row is 40 matches, from `npm run balance 40 "" 7000`. Matches within half a meter are draws and make up the difference.

| Left against right | Ground | Left wins | Right wins | Average gain |
|---|---|---|---|---|
| Charge against charge | flat | 18 | 20 | -0.1 m |
| Charge against charge | hill | 16 | 20 | -0.8 m |
| Charge uphill against charge downhill | ramp | 0 | 40 | -15.5 m |
| Plan against charge | flat | 26 | 11 | 3.1 m |
| Charge against plan | flat | 12 | 26 | -3.5 m |
| Plan against charge | hill | 34 | 2 | 5.0 m |
| Charge against plan | hill | 0 | 37 | -5.7 m |
| Second general against charge | hill | 28 | 11 | 2.4 m |
| Charge against second general | hill | 6 | 29 | -3.1 m |
| Plan against second general | hill | 37 | 1 | 7.1 m |
| Second general against plan | hill | 3 | 37 | -6.6 m |
| Digging in all match against second general | hill | 0 | 40 | -12.2 m |

- **The generals.** 128 matches each, half from either side: the second beats the first 121 to 4, the third beats the second 90 to 32 and the fourth beats the third 112 to 14. A test checks the order. Charging at everybody beats the first one 34 to 4 in 40, so a beginner has a way in.
- **Knots.** Measured before the riders came: share of everyone standing who is tangled up in a knot of three squads or more, in the last minute, in 12 matches against the second general: a plan 35% at first and 0.1% now, the second general 27% and 0.4%, a charge 24% and 2.3%. A test keeps it under 18%.
- **Neither country is favored.** The plan against itself: 755 to 768 on the mountain in 1,600 fresh matches. Measured earlier: 359 to 370 on flat ground in 800, and a charge against itself 57 to 56 on the mountain in 120. Before a fix it was not fair: a charge against itself went 127 to 87. When two fighters stood in one column, the one with the lower number stepped to the squad's left, which is uphill for one country and downhill for the other. A test now plays two armies that are mirror images of each other and fails if they stop being that. Another plays a match twice, the second time with the countries swapped, and compares every step: in 100 matches on the mountain between good generals nothing differed.
- **The ground matters.** Measured before the riders came: holding your own ledge beats a charge 49 to 1. The best opening on the old hill, one stretch further up, only won 37 to 11 on the mountain, because it climbs a rock face first.
- **The scripted plan:** walk everyone to the ridge along the ledge they start on. Then give every squad an opponent of its own, dig in until that one is clearly more tired and shove. Riders go for whoever is near, busy and not a pole, back off and do it again. Whoever stands under a sack steps aside. Choosing whom the riders go for is worth something: the plan beat a charge 20 to 2 with it and 16 to 6 without, in 24 matches each.
- Tests watch every fighter on every step of whole matches: nobody gets stuck, leaves the field or stays down too long, and every match ends on time.
- With 96 fighters on the field and most of them in one heap, the rules take 0.11 ms a frame and the poses and page 0.32 ms, on a 4-core Intel Xeon server at 1920 x 1080. A real match has 80 and is 78 draw calls and 510,000 triangles, shadows included.
- A script played the built file with a real mouse and keyboard, and with touch on a screen of 844 x 390, in Chromium: every order arrives, replaying leaves nothing behind and the page never touches the network.
- Pictures of the start, the clash, a topple, a roll, a sulk, a sack on its way, a pony without its rider and the end were looked at, one without color, and one at phone size.

### Not checked

- **Whether it is over too soon.** Between two equal generals on the mountain, whoever leads at half time won 9 matches of 10. Faster or slower posts change nothing about it. With favors it is about 7 of 10, see `docs/STORY.md`. If it feels decided too early to Santtu, that is the next thing to work on.
- **A person playing.** The computer was tuned against scripts, so it may be too easy or too hard. The steps between the generals are large for a script. For a person they may be too large or not there at all.
- **A real phone or tablet.** Fingers and frame rate are only tried on an imitation.
- **Frame rate on a real graphics card.** The machine that measured has none. Press F in the game to see the real number.
- **Sound.** Nobody has heard it, the new blows, stones, sacks and the creak of the beam included.
- **Firefox, Safari, Windows and Mac.** Only Chromium on Linux was tried.
- **Six squads in one pair of hands.** That is two more than before, and nobody has tried to keep up with them.
- **Motion at full speed.** The animation was looked at frame by frame, not watched.
