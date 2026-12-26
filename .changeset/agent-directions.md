---
"@heygrady/hexagonoids-engine": minor
"@heygrady/hexagonoids-environment": minor
"@heygrady/hexagonoids-demo": minor
---

Agents now see things where they really are. Directions and speeds come from the ship's own axes, which
the engine exports as `getShipAxes`. `yawToBearing` is gone. Agents from before this change are no use
after it.
