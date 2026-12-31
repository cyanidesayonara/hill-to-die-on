# Decisions

To change a settled one, propose it. Do not argue it again in code.

## Settled by Santtu, 2026-12-24

1. Two made-up countries, a border on a mountain, no guns, non-lethal, satirical.
2. The shoving match is built first. Economy and everything else wait until it seems viable.
3. The game goes on a public website, like Santtu's other games. The repo started out private.
4. The name stays. A subtitle may make it more distinct.
5. It is not only about shoving. There are melee weapons after the traditional Indian and Chinese ones, and different kinds of soldiers with different skills.
6. The mountain is what sets this strategy game apart. Maps should be more hilly and mountainous.
7. It has to be fun, challenging, fair and balanced.
8. The next steps, in this order: riders and a machine that throws on the first mountain, then a larger valley with a road, supplies and huts, then a decision on the full game and its economy.
9. Material comes from how the real border works, see `docs/REALITY.md`, with imagination on top. The events stay out of it.

## Settled by Santtu, 2026-12-31

10. The idea is good and the game goes forward. It is a lot at the beginning, so it gets a tutorial.
11. It gets characters, animations and cutscenes, and the good ideas so far become a first complete version. Santtu then tests all of it.

## Proposed

- **three.js, TypeScript and Vite for the prototype.** It opens in a browser in seconds, and two of Santtu's other games already work this way. Many small fighters are drawn as instances of a few models. It does not settle the engine for the full game: decide that after the prototype, with the number of fighters it managed. The prototype is built this way. Rules and poses for 512 fighters fit in 1 ms, and drawing on a real graphics card is not measured yet.
- **Names for the two countries.** The prototype says Round Country and Square Country, after their shapes. Three pairs to choose from, all plain English words so that they point at no people and no place: *Hither and Yon* (each is sure it is the Hither one), *Status and Quo*, *Dibs and Keeps*. Nobody has searched if they are taken.

- **The story, its characters and every line in it,** see `docs/STORY.md`. The characters go by what they are, the Round General and the Square Minister, until the countries have names.
- **Television gives favors,** most of all to whoever is losing, see `docs/STORY.md`.
- **Both countries share one rack of weapons.** Shields, poles, mallets, slings, ponies and one machine that throws, taken from both traditions and carried by both sides, round on one and square on the other. If one country had the Indian weapons and the other the Chinese ones, anyone could name the real countries, and the game would have a favorite. All the bad ends are padded.

## Has it been done before?

Searched on 2026-12-24. Only search results were read, not the pages themselves, and no trademark register was checked.

- **The conflict, yes.** [FAU-G](https://en.wikipedia.org/wiki/Fearless_and_United_Guards) from 2021 is an Indian mobile brawler about the real clash, with melee weapons, told from one side. [Infinite Kashmir](https://miserytourism.itch.io/infinite-kashmir) is a small satirical browser game about people who fight with sticks and stones to prevent a nuclear war, listed as in development.
- **This take on it, not found.** No strategy game turned up with crowds, made-up countries and no side taken.
- **The name, yes, by small things.** [A jam game](https://ryanwestby.itch.io/a-hill-to-die-on) and [a tabletop adventure](https://adversaria.itch.io/a-hill-to-die-on) are both called *A Hill to Die On*. Nothing by that name turned up on Steam. It is also a common saying, so it is hard to search for.

## Open

- **The subtitle.** The title card says *Eleven Meters of Gravel*, which is a proposal. Others: *Victory for Both Sides*, *The Gravel War*.
- **The two countries:** names, colors, shapes and what each is vain about.
- **The camera and look.** The prototype should show, not ask.
- **One player against the computer, two players, or both.** Santtu asked on 2026-12-24 if two people could play head-to-head without a server he has to pay for. Proposal, for after the prototype: both. The match runs from a seed and a list of orders, so two browsers can connect directly (WebRTC) and send each other only the orders. An invite code pasted into a chat replaces the matchmaking server. Known limits: some networks refuse direct connections and would need a paid relay, and two different browsers may round differently and drift apart, which has to be checked for.
- **Which screens.** Bigger ones first. Santtu asked on 2026-12-24 if it could work on a phone or tablet. The prototype now takes fingers as well: six squads and four orders fit on a phone held sideways. It has only been tried on an imitation phone, never on a real one.
