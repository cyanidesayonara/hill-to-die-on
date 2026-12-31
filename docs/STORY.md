# The first complete version

Santtu asked for it on 2026-12-31: a tutorial, because it is a lot at the beginning, characters, animations and cutscenes, and the good ideas so far in one game that can be played from start to end. How it is done is a proposal, and so are all titles, names and lines. They live in `src/story/script.ts` and `src/story/chapters.ts`.

## The story

Seven chapters and an ending. Every chapter starts with a scene and adds one thing. The first ones are the tutorial: a porter explains, and the other side stands still until you have done it.

| | Chapter | New | Against |
|---|---|---|---|
| 1 | A Pebble | One squad: choose, walk, push, hold, brace | Sparring that does what the lesson needs |
| 2 | Everybody Brings a Friend | Three squads, who beats whom, falling back, lines | The parade |
| 3 | Stones Are Not Weapons | The mountain, slings and riders | The parade |
| 4 | It Is Agricultural | The machine | The second general |
| 5 | A Temporary Hut | The valley: huts, porters and tea | A general who only rushes |
| 6 | Live from the Ice | The lake, television and favors | The second general, with a television |
| 7 | The Summit | Nothing | The best general |

A lost chapter can be played again, or you report a victory and go on, as both governments do anyway. In the end the border is exactly where it was and both have won.

- **Seven characters:** a general and a minister for each country, a reporter, a porter who works for both and a pony that is promoted after every chapter. Everybody but the pony talks in a mumble that is no language.
- **Neither country is the hero of the scenes.** Both have the same number of lines and take turns to speak first, and a test counts it.
- **The scenes are played by the game itself,** with the same shapes as everything else. There are no video files.

## Television

A crew films one place on the border and says where it goes next. Whoever falls in the frame has the sympathy of their ministry, and up to four and a half times as much when far behind. The other side gets a little for the glory. A full bar is one favor, and two can be kept:

- **Tea:** breath for everybody who stands.
- **A band:** whoever sulks comes back at once, and everybody trots for ten seconds.
- **A holiday:** nobody fights, the clock stands, and whoever asked for it rests more than the other side.

It is there because an early lead used to decide the match. Between two equal generals on the mountain whoever led at half time won 9 of 10. Now it is about 7 of 10.

## The lake

A third map: ice between two shores, with an island in the middle. Boots hold less than half as well on ice, so the island decides who shoves whom. Matches are closer there: an average end of 1.8 m against 3.5 on the mountain.

## Measured

- **The first chapter** was played 180 times by a script that does what the porter says, quickly and slowly. All 180 got through, in about a minute. Before a fix one in three hung: the resting opponents walked back into the squad they were meant to leave alone.
- **How hard it gets.** Wins out of 32 for a player who only shoves, one who gives every squad an opponent, and the best script: chapter 2: 16, 16, 32. Chapter 3: 14, 32, 31. Chapter 4: 6, 13, 27. Chapter 6, out of 64: 7, 2, 47. Chapter 7: 0, 0, 16. In chapter 6 the best script without favors wins 4.
- **What a favor is worth.** The same plan with one kind of favor against itself without any, 128 matches each on the mountain: tea 88 to 36, a band 87 to 29, a holiday 66 to 55. All three used with sense: 88 to 32.
- **The generals still come in order.** Mountain, 128 matches each: 119 to 5, 115 to 8 and 91 to 20. Lake, 192 each: 157 to 22, 160 to 18 and 120 to 49. Valley, 40 each: 30 to 7 and 30 to 9.
- **Neither country is favored.** The best general against himself: 314 to 335 on the lake in 800 matches and 175 to 191 on the mountain in 400. A test plays matches twice with the countries swapped, now on the lake as well. It found two rules that knew left from right: two people on the very same spot always parted the same way, and a favor could depend on the order in which small change was added up.
- A match on the lake is 83 draw calls and 512,000 triangles, as on the mountain. The biggest scene is 121 and 115,000.
- A script played the whole story in Chromium with a mouse and with touch at 844 x 390: every scene, the lessons, favors, winning, losing, the menu and coming back later. Random clicks and keys for a minute at a time found no error and nothing left behind.

## Asked of Santtu

1. Did you know what to do after the first two chapters, without reading anything twice?
2. Which scene was funny, and which one did you want to skip?
3. Did you ever fall over on purpose for the camera?
4. Was the last general too hard?

## Not checked

- **A person playing.** How hard a chapter is was only measured with scripts.
- **The jokes.** Nobody has laughed at them yet.
- **Sound:** the music, the mumbling and the effects were never heard by anybody.
- **The holiday** is worth much less than the other two. Whether anybody would choose it is open.
- **A real phone or tablet,** a real graphics card, Firefox and Safari.
