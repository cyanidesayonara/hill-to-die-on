# Hill to Die On

A strategy game about two made-up countries fighting over a border on a mountain with sticks, stones and padded mallets. No guns, nobody dies, and the border is worth nothing.

It can be played from start to end, against the computer, with a mouse or with fingers: a story in seven short chapters that teaches the game on the way, and free matches on three maps. The mountain and the frozen lake take three minutes, the valley with its three passes ten.

Every merge to `master` puts it on https://cyanidesayonara.github.io/hill-to-die-on/.

## Run it

Needs Node 22.18 or newer.

```
npm install
npm run dev       play it while working on it
npm run build     one file, dist/index.html, that opens without a server
npm test          whole matches played by scripts, about two minutes
npm run balance   who beats whom over many matches, or `npm run balance 40 valley`
```

`npm run look`, `npm run drive` and `npm run heap` take pictures, play the built file with a mouse and with fingers, and measure frame time. They need Playwright with Chromium on the machine.

`src/sim` is the match: a seed and orders in, no page and no pictures. `src/story` is what is said and taught. `src/view` is everything you see and hear. The numbers that decide how it plays are in `src/sim/tuning.ts`.

## Read

- `docs/VISION.md`: what the game is
- `docs/DECISIONS.md`: what Santtu has settled, and what is still open
- `docs/PROTOTYPE.md`: the shoving match, and what it has to prove
- `docs/STORY.md`: the first complete version: chapters, characters, television and the lake
- `docs/VALLEY.md`: the second map, how it plays and what was measured
- `docs/REALITY.md`: how the real border works, and what the game takes from it
- `docs/BACKLOG.md`: what comes next, in order
- `AGENTS.md`: how to work here

All rights reserved.
