---
'@heygrady/hexagonoids-engine': minor
---

`@heygrady/hexagonoids-engine/solid` needs Solid 2. A change through `tick`, `mutate` or `reseed` is still visible as soon as the call returns. Do not call them inside `onSettled` or an effect: Solid 2 cannot apply a change at once there.
