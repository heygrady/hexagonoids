---
'@heygrady/hexagonoids-engine': minor
---

`@heygrady/hexagonoids-engine/solid` needs Solid 2. A change through `tick`, `mutate` or `reseed` is still visible as soon as the call returns. Call them from a frame callback or an event handler. Solid 2 throws an error when a component, a memo or an effect's compute changes the game, and it cannot apply a change at once inside `onSettled` or an effect.
