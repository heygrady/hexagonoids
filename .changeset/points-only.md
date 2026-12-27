---
'@heygrady/hexagonoids-environment': minor
'@heygrady/hexagonoids-demo': minor
'@heygrady/hexagonoids-app': minor
---

Pilots are trained for points of the game, and for nothing else. Before, a second near another ship paid up to 60 points, and
the longer a generalist trained, the more it lived on that and the less it fired.

A generation flies together in the arena, as opponents of each other. `createTraining({ alone: true })` and
`demo train --alone` let each network fly alone in Play, as observe mode does. `flyTogether` and `scoreTogether` are for those who
want to do the same, and `flyForGoal` now always flies alone in Play.

The saved pilots of the arena start over, because they learned another game.
