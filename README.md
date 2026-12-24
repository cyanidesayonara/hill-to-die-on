# Hill to Die On

A strategy game about two made-up countries fighting over a border on a mountain with sticks, stones and padded mallets. No guns, nobody dies, and the border is worth nothing.

There is one playable thing: a prototype of a single match, three minutes against the computer, with a mouse or with fingers.

Every merge to `master` puts it on https://cyanidesayonara.github.io/hill-to-die-on/, once GitHub Pages is turned on for this repo.

## Run it

Needs Node 22.18 or newer.

```
npm install
npm run dev       play it while working on it
npm run build     one file, dist/index.html, that opens without a server
npm test          whole matches played by scripts, about 25 seconds
npm run balance   who beats whom over many matches
```

`npm run look`, `npm run drive` and `npm run heap` take pictures, play the built file with a mouse and with fingers, and measure frame time. They need Playwright with Chromium on the machine.

`src/sim` is the match: a seed and orders in, no page and no pictures. `src/view` is everything you see and hear. The numbers that decide how it plays are in `src/sim/tuning.ts`.

## Read

- `docs/VISION.md`: what the game is
- `docs/DECISIONS.md`: what Santtu has settled, and what is still open
- `docs/PROTOTYPE.md`: the shoving match, and what it has to prove
- `docs/BACKLOG.md`: what comes next, in order
- `AGENTS.md`: how to work here

All rights reserved.
