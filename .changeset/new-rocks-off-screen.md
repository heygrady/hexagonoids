---
'@heygrady/hexagonoids-engine': minor
'@heygrady/hexagonoids-app': patch
---

New large rocks always start off screen. More than a quarter of them used to appear in view, because the camera turns and trails behind the ship. The engine has a new hook for this, `isRockOnScreen`. A rock that the player would see starts further out. Without the hook, nothing changes.
