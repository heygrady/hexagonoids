---
'@heygrady/hexagonoids-engine': minor
'@heygrady/hexagonoids-environment': minor
'@heygrady/hexagonoids-demo': minor
'@heygrady/hexagonoids-app': minor
---

There is always a rock to shoot or dodge. Rocks stay near the ship: one that flies off comes in again from
another side after a few seconds, where it used to be gone for most of a minute. New rocks always start off
screen; more than a quarter of them used to appear in view. Waves start with 3 large rocks and grow by one,
up to 12, and the next comes when 2 rocks are left.

For code that uses the engine: `supplyRocks` replaces `checkWaveSpawn` and `evaluateWaveSpawnGate`, and five
constants replace all the `ROCK_WAVE_*`, `ROCK_SPAWN_*`, `ROCK_ENCOUNTER_*` and `SCORE_*` ones. The wave number
moved from the game to each player, so `useWave` is gone too. Set `rockSupply` to `false` for a game that places
its own rocks. The new hook `isRockOnScreen` keeps rocks from appearing in view.

Scenario banks have a new form (`compact-v7`), and older ones are refused. Agents from before this change have to
be trained again.
