---
'@heygrady/hexagonoids-environment': minor
'@heygrady/hexagonoids-demo': minor
'@heygrady/hexagonoids-app': minor
---

Hunters and generalists of the arena learn to get out of the way of rocks. After each world, all of its networks get the same
four close calls: moments of that world, two seconds before a ship hit a rock. A network loses points for those that it does not
survive. After 500 generations, pilots hit a third fewer rocks and make a fifth more points.

A `Goal` says with `closeCalls` whether it has them. The miner does not, because it learned to keep away from rocks.
`flyTogether` has a new option, `onCloseCall`, and `getsAway` says whether a pilot survives such a moment.

The saved pilots go on, because they see and do the same as before.
