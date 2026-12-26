# How rocks fill the world

In the arcade game of 1979, a rock that leaves the screen comes back on the other side at once, and a
wave ends when its last piece is gone. A globe has no edges. A rock that flies off needs about a
minute to go around, and the screen shows only 3% of it. So the engine makes its own edge.

The code is `src/features/engine/rock/rockSupply.ts`. `step()` calls it once, at the end of a tick.

## The rules

1. **Rocks live near ships.** A rock is lost when it is more than `ROCK_RANGE` from every ship, flies
   away from the nearest one, and is off screen. A lost rock comes in again, with the same size and
   speed, around the ship with the fewest rocks. At twice that range a rock is lost whichever way it
   flies. That matters when a ship starts again somewhere else on the globe.
2. **Rocks come in from outside.** They start at `ROCK_RANGE`, out of range of the other ships if there
   is such a place, and fly at the ship, give or take `ROCK_AIM_SPREAD`. The app says through the
   `isRockOnScreen` hook what the player can see. A rock that would be in view starts further out.
3. **Each player has waves of their own.** The next one comes when `WAVE_LEFTOVER_ROCKS` or fewer are
   left around the ship. The first brings `WAVE_FIRST_ROCKS` large rocks. Each one after that brings one
   more, up to `WAVE_MOST_ROCKS`.
4. **A crowd of ships is not a crowd of rocks.** No wave comes while the world holds more than one wave
   for each ship. Ships that fly together share the rocks around them.

5. **The arena has no waves.** A lost rock is gone there. Each ship that has too few rocks around it gets a new large one, so
   that there are always `ARENA_ROCKS`. Two medium rocks count as a large one, and four small ones too. With waves the arena ran
   dry: many ships leave small pieces everywhere, those came back again and again, and kept the next wave away.
6. **In the arena a rock is lost only a little further out,** at 1.25 times `ROCK_RANGE`. A new rock starts right at the
   range, and often another ship is nearer that it does not fly to. It used to be lost in the next tick: 550 large rocks
   came in each minute, and 72% of them were gone at once.

The rules are the same in the browser and in training. Only the hook differs, because an agent has no
screen.

## The six numbers

They are in the "Waves" part of `src/features/engine/constants.ts`.

| Constant              | Value | A higher value means                                                    |
| --------------------- | ----- | ----------------------------------------------------------------------- |
| `ROCK_RANGE`          | 32°   | rocks are gone for longer, and more of them are out of view             |
| `ROCK_AIM_SPREAD`     | 60°   | more rocks pass by, and fewer fly straight at the ship                  |
| `WAVE_FIRST_ROCKS`    | 3     | a harder start                                                          |
| `WAVE_MOST_ROCKS`     | 12    | a harder end: this is where the climb stops                             |
| `WAVE_LEFTOVER_ROCKS` | 2     | the next wave comes sooner, so there is less of a breath between two    |
| `ARENA_ROCKS`         | 7     | a fuller arena                                                          |

`ROCK_RANGE` must stay larger than the view. On a 16:9 screen the corners are about 29° from the middle,
and the camera trails behind a fast ship. It also leans ahead then, and shows more in two of the corners. Rocks come in from
other sides in that time. If the range is too small the game still works, but rocks start
further out than it says.

## A game without a supply

Set `state.rockSupply = false` to place every rock yourself. Tests that need an empty world do.

The title screen has no ship. The app calls `spawnWave` and `returnLostRocks` itself, around the place
that the camera looks at.
