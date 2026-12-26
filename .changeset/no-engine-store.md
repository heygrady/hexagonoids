---
'@heygrady/hexagonoids-engine': minor
---

`@heygrady/hexagonoids-engine/solid` is gone, with `createReactiveEngine` and all its hooks. Use `createGame`, whose state
is a plain object. It has `reseed` now, and the option `hooks`, for every tick that gets none of its own. To show something
of the game on a page, read `game.state` in a frame callback. The package no longer needs Solid.
