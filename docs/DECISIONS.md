# Decisions

To change a settled one, propose it. Do not argue it again in code.

## Settled by Santtu, 2026-12-24

1. Two made-up countries, a border on a mountain, no guns, non-lethal, satirical.
2. The shoving match is built first. Economy and everything else wait until it seems viable.
3. The repo is private.

## Proposed

- **three.js, TypeScript and Vite for the prototype.** It opens in a browser in seconds, and two of Santtu's other games already work this way. Many small fighters are drawn as instances of a few models. It does not settle the engine for the full game: decide that after the prototype, with the number of fighters it managed. The prototype is built this way. Rules and poses for 512 fighters fit in 1 ms, and drawing on a real graphics card is not measured yet.
- **Names for the two countries.** The prototype says Round Country and Square Country, after their shapes. Three pairs to choose from, all plain English words so that they point at no people and no place: *Hither and Yon* (each is sure it is the Hither one), *Status and Quo*, *Dibs and Keeps*. Nobody has searched if they are taken.

## Open

- **The title.** A small jam game called *A Hill to Die On* is on itch.io. No trademark register has been searched.
- **The two countries:** names, colors, shapes and what each is vain about.
- **The camera and look.** The prototype should show, not ask.
- **One player against the computer, two players, or both.** Santtu asked on 2026-12-24 if two people could play head-to-head without a server he has to pay for. Proposal, for after the prototype: both. The match runs from a seed and a list of orders, so two browsers can connect directly (WebRTC) and send each other only the orders. An invite code pasted into a chat replaces the matchmaking server. Known limits: some networks refuse direct connections and would need a paid relay, and two different browsers may round differently and drift apart, which has to be checked for.
- **Which screens.** Bigger ones first. Touch is not a target for now.
