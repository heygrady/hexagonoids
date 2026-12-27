---
'@heygrady/hexagonoids-app': minor
'@heygrady/hexagonoids-engine': minor
'@heygrady/hexagonoids-environment': minor
'@heygrady/hexagonoids-demo': minor
'@heygrady/hexagonoids-telemetry': patch
---

"Opponents" goes from 0 to 10, and "Play" is gone from the menu. With 0 you are alone on the whole globe, for three rounds. There are
more and more rocks while you live: each minute brings as much again as there was at the start. Each round begins with the amount that
you chose. After a round the camera pulls back until
you see the whole globe. The top right has your earlier rounds, and the result has your best game. High scores has one list for games
alone and one for games with opponents. Old scores of Play are not kept.

For code that uses the engine: `startArena` with 0 opponents takes the place of `restartGame`, and `state.rockGrowth` says how much rock
comes on top in a minute. The game mode `single` is gone, and so are the waves: `supplyRocks`, `spawnWave`, `returnLostRocks`, `waveSize`,
`ROCK_RANGE`, `ROCK_AIM_SPREAD`, the `WAVE_*` constants and the `wave` of a player. `fillGlobe` and `rockAmount` are new.

Training with `alone`, observe mode and `demo exam` fly in this game too, so their scores do not compare with older ones.
