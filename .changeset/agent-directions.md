---
"@heygrady/hexagonoids-engine": minor
"@heygrady/hexagonoids-environment": minor
"@heygrady/hexagonoids-demo": minor
---

Agents now see things where they really are. Directions and speeds come from the ship's own axes, which
the engine exports as `getShipAxes`. `yawToBearing` is gone, `buildRockPerceptionPrecompute` no longer
takes a direction, and scenario banks have a new form (`compact-v6`) that keeps the ship's frame. Agents
and scenario banks from before this change are no use after it. The bank is built again.
