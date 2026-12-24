# The valley

Built on 2026-12-24, as the second step in `docs/DECISIONS.md`. Santtu approved the step: a larger valley with a road, supplies and huts. Everything about how it works is a proposal. Change what does not play well and write down why.

## The question it answers

Does the shoving match get better when there is something to decide before anybody shoves? If it does, there is a reason to talk about a full game.

## How it plays

- **The map** is 112 m wide and 84 m deep, about three times the mountain each way, and a match lasts 10 minutes. A wall of rock stands between two valleys with three ways through: a wide low pass, a short middle one and a steep high one. Both halves are the same.
- **The squads** are the six from the mountain, with the same orders. They find their own way round the rock.
- **Huts.** Nine spots marked with stakes, three on the road through each pass. Three people who stand there for 12 seconds with nobody to object put up a hut, and the border goes round it, whoever stands on it. Opponents take it down in 8 seconds.
- **Tea.** Four porters on each side carry it from the camp to the hut that has least. Whoever rests beside tea is fresh in a few seconds. Anywhere else, rest is a third of what it is on the mountain.
- **The road.** A porter who meets an opponent drops the tea and runs. A hut without tea closes: the keeper lasts 90 seconds on one load and 30 more on pride.
- **Losing.** A squad that is shoved over to the last one gathers at its nearest hut, or in camp.
- **The score** is still the average along the whole border. Huts and tea count for nothing at the end.

The small map in the corner shows all of it. Press it to look there, or press it with the right button to send the chosen squads there. Pressing a squad's card twice finds the squad.

## Where it comes from

`docs/REALITY.md`: standoffs that begin with somebody building something, and posts that live on what is carried up. Nothing here is a real pass, post or event. The porters are never hurt and never the joke. Every hut is officially temporary.

## The generals

1. **Charges** at whoever is nearest and never looks at a hut. His riders are for the parade.
2. **Builds huts** and forgets about them, thinks slowly and waits for company in front of a crowd.
3. **Stops for tea,** and sends his riders to stand on your road.

## Changed on the way, and why

- **A hut needs tea.** At first it stood for nothing. Riders who stopped 93 loads in one match lost it all the same, so the road did not matter.
- **Tea works fast.** When resting beside it was no better than on the mountain, the side with no tea at all still won 8 matches of 24, and stopping for it did not pay. Now that side wins 4 of 24.
- **The best general does not guard.** One who went back for every threatened hut lost to one who kept going forward, 9 to 13. Waiting for company looked wise and lost 9 to 14.
- **The rock is lower and the hills are higher.** At 6 m the rock hid half of the pass behind it. It is 4 m now, and the camera looks down more steeply than on the mountain.
- **One country had shorter roads.** The camps, the middle huts and the bends in the road lay exactly between two squares of the map that squads find their way on, and both sides were given the square to the right. The left side won 74 matches of 116. The check with two mirrored armies had not seen it, because it stopped after 27 seconds. Now a test measures the way to every hut, camp and bend from both sides, and 100 fresh matches went 46 to 46.

## Measured

Meters are the average along the border. Every row is 40 matches, from `npm run balance 40 valley 9000`. Draws make up the difference.

| Left against right | Left wins | Right wins | Average gain |
|---|---|---|---|
| Third general against himself | 20 | 16 | 0.6 m |
| First general against himself | 19 | 21 | -1.2 m |
| Second against first | 32 | 8 | 6.8 m |
| Third against second | 30 | 10 | 5.0 m |
| Third against first | 34 | 6 | 9.1 m |
| Third against the same one who never stops for tea | 24 | 14 | 2.0 m |
| Third against the same one who never raids the road | 28 | 8 | 5.1 m |

- Tests watch every fighter on every step of a whole match: nobody leaves the field, stands in the rock or gets stuck on the way.
- The rules, both generals included, take 0.08 ms a step and 1 ms at worst. Poses and page take 0.22 ms a frame. That is with 80 fighters on a 4-core server. A view of the whole valley is 190 draw calls and 635,000 triangles, against 78 and 480,000 on the mountain.
- A script played the built page with a mouse and with touch at 844 x 390, in Chromium: changing the map, looking and sending through the small map, finding a squad and starting over.

## Asked of Santtu

1. Did you ever have to choose between two passes, and was it a hard choice?
2. Did you know what the tea was for without reading it here?
3. Is 10 minutes too long, or too short?
4. Would you rather play this or the mountain?

To try: send two squads through different passes and build on the way, then ride round to the crossing in front of their camp and watch the porters.

## Not checked

- **A person playing.** The generals were only measured against each other. Six squads in three places may be too much to look after.
- **A real phone or tablet,** a real graphics card, Firefox and Safari.
- **The sound** of a hut going up or coming down.
- **Tactics nobody has scripted.** The scripts never build a line across a pass, trap a squad in one or use the hills to throw from.
