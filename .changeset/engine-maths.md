---
'@heygrady/hexagonoids-engine': patch
'@heygrady/hexagonoids-environment': patch
---

The engine has its own `Vector3` and `Quaternion`, and exports them. It no longer needs Babylon.js, and neither
does training. Games play the same, to the last bit.
