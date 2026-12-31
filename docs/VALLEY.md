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

A squad with a long way to go walks as a column and spreads out into its line when it arrives or when opponents come near. If somebody is attacked where you are not looking, a bell rings, the squad's card flashes and a red ring closes in on the place on the small map. The space bar goes there. People behind the rock show through it as plain shapes.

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
- **Squads got stuck.** A player who clicks at random, played by a script, found people standing still for up to 30 seconds. Wide lines did not fit through a pass and their ends held everybody back, a long column waited at a corner for its own tail, and two thrower crews stood nose to nose for three minutes. The random player is a test now, and nobody stands longer than 20 seconds.
- **One country had shorter roads.** The camps, the middle huts and the bends in the road lay exactly between two squares of the map that squads find their way on, and both sides were given the square to the right. The left side won 74 matches of 116. The check with two mirrored armies had not seen it, because it stopped after 27 seconds. Now a test measures the way to every hut, camp and bend from both sides, and 100 fresh matches went 46 to 46.
- **And three more ways to favor the left.** In 2,000 later matches the left side still won 1,011 of the 1,920 that were not draws. The check with mirrored armies saw nothing, because both do the same thing at the same moment. So a test now plays a lopsided match twice, the second time with the countries swapped, and compares every step. It found that when both countries had a hut behind the other's, the hut on the right decided where the border went, which is always the left country's. That from one middle hut to the next, where both ways round the rock are equally long, everybody went left: a quiet walk for one country and past the camp of the other. And that a general who found two huts equally good took the left one. Now two huts that disagree move nothing, everybody goes round their own side and the general prefers the hut further forward.

## Measured

Meters are the average along the border. Every row is 40 matches, from `npm run balance 40 valley 9000`. Draws make up the difference.

| Left against right | Left wins | Right wins | Average gain |
|---|---|---|---|
| Third general against himself | 23 | 15 | 1.3 m |
| First general against himself | 22 | 18 | 0.7 m |
| Second against first | 27 | 13 | 6.6 m |
| Third against second | 36 | 4 | 6.2 m |
| Third against first | 31 | 9 | 7.2 m |
| Third against the same one who never stops for tea | 29 | 11 | 5.1 m |
| Third against the same one who never raids the road | 22 | 15 | 2.7 m |

That was before television came to the valley. With it the second beats the first 30 to 7 and the third the second 30 to 9.

- **Neither country is favored.** The first general against himself: 320 to 320 in 640 fresh matches. The third against himself: 296 to 319.
- Tests watch every fighter on every step of a whole match: nobody leaves the field, stands in the rock or gets stuck on the way.
- The rules, both generals included, take 0.08 ms a step and 1 ms at worst. Poses and page take 0.22 ms a frame. That is with 80 fighters on a 4-core server. A view of the whole valley is 112 draw calls and 710,000 triangles, against 78 and 510,000 on the mountain.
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
- **Cleverer tactics.** Seven simple tricks were played by scripts: everybody in one ball, crowding the camp of the other side, everybody round the flank, digging in at the middle huts, two squads for each pass, running from empty hut to empty hut and waiting at home. None beats the second or the third general. Nobody has tried to trap a squad in a pass or to throw from the hills.
