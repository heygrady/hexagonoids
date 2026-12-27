---
title: The arena can be on every world that was won
status: open
track: game
created: 2026-12-26
updated: 2026-12-26
---

A world that is won in the campaign opens in the arena. At the same time the choice of a population goes away.
[How it works](../../../apps/hexagonoids/docs/structure.md#the-arena).

## Decisions

- **A world stays open for ever,** also when the campaign starts over. So the won worlds have a place of their own in storage
  (`campaign/wonWorlds.ts`). The worlds of the campaign that is saved count too, because the first campaigns did not write it down.
- **The rules are those of Home:** three rounds, envoys of all worlds, and the opponents and rocks that the player chose. The rocks are scaled to the ground, the opponents are not.
- **The league counts on Home only.** Else the order of the campaign would depend on where the player likes to be.
- **All scores go on the same two lists for now,** with the world of each one.
- **The game always flies with the current populations.** Heroes and fresh populations are gone. Heroes that a browser has saved stay there, and
  nothing reads them.
- **A reset is for all pilots, of Home too, and removes none.** It gives them other names in the storage, with the time in them:
  `kept-2026-12-26T09:30:00.000Z-pale-3` was `pale-3`. With the old name back, they fly again. All pilots then start from nothing.

## Done when

- [x] The row "World", with the open worlds in the order of their orbits. The choice is remembered.
- [x] The last board of a campaign game says when a world is open for the first time.
- [x] The globe behind the menu is the chosen world. In a measurement no picture came late.
- [x] The population row, heroes and fresh pilots are gone, with their tests and telemetry.
- [x] "Reset population" in the settings, on a second press.
- [x] `structure.md`, the older tickets and the changesets say the same.
- [x] The whole test suite and the browser suite pass, and there is a build with telemetry to play.
- [ ] The owner has played it.

## How to check

- The suites: `yarn build:packages`, then `yarn check`, `yarn fmt:check` and `yarn vp test --run`, and then `yarn test:browser`. Not two of
  them at once.
- The tests of this: `yarn vp test --run arenaWorld campaignGame GameMenu savedPopulations`.
- By hand: win a world in the campaign, look at the last board, then open the arena.
- A build that records telemetry: `LOCAL_TELEMETRY=1 yarn build`. The site is in `apps/hexagonoids/dist`.

## Open questions

- None.

## Log

- 2026-12-26: built, and the tests of the changed parts pass.
- 2026-12-26: finished. It waits for the owner to play it.
- 2026-12-26: the number of opponents is no longer scaled. Eight are eight on Pale, too, as in the campaign. Four were far too easy there.
