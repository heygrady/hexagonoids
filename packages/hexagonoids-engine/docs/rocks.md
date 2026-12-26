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

5. **The arena has waves for the person only.** The opponents stay near the person and share those rocks. A wave brings
   `ARENA_ROCKS` large rocks, or as many as the game was started with. Each one after that brings one more, up to
   `ARENA_WAVE_GROWTH` more. The next one comes when `ARENA_LEFTOVER` of a first wave is left, where two medium rocks count
   as a large one, and four small ones too. So there is a breath between two waves.
6. **In the arena a small piece that is lost is gone.** Larger rocks come in again. Many ships leave small pieces
   everywhere. When those came back too, they kept the next wave away, and a long game ran dry.
7. **In the arena a rock is lost only a little further out,** at 1.25 times `ROCK_RANGE`. A new rock starts right at the
   range, and may pass the person at a distance.

What that does, measured around a rule-based pilot that cannot crash, with four learned opponents. "On screen" is within 16° of
the ship, and a calm moment is three seconds or more with at most one rock there:

| Game                                       | Rocks on screen | At most one | Eight or more | Calm moments a minute | Between them, median and longest tenth |
| ------------------------------------------ | --------------- | ----------- | ------------- | --------------------- | -------------------------------------- |
| Play                                       | 1.4             | 60%         | 0%            | 3.9                   | 4 s, 15 s                              |
| Arena before: always 7 around every ship   | 2.4             | 39%         | 2%            | 2.8                   | 9 s, 40 s                              |
| Arena with 4 rocks                         | 0.8             | 81%         | 0%            | 4.0                   | 2 s, 8 s                               |
| **Arena with 8 rocks**                     | 1.5             | 60%         | 0%            | 4.0                   | 5 s, 20 s                              |
| Arena with 12 rocks                        | 2.0             | 51%         | 1%            | 3.7                   | 5 s, 25 s                              |
| Arena with 16 rocks                        | 2.4             | 41%         | 3%            | 3.0                   | 7 s, 39 s                              |

It stays that way for 15 minutes, and with 2 or 10 opponents.

The overseer's world has no waves, and nothing is lost there: see [the overseer](overseer.md#the-rocks).

The rules are the same in the browser and in training. Only the hook differs, because an agent has no
screen.

## The numbers

They are in the "Waves" part of `src/features/engine/constants.ts`.

| Constant              | Value | A higher value means                                                    |
| --------------------- | ----- | ----------------------------------------------------------------------- |
| `ROCK_RANGE`          | 32°   | rocks are gone for longer, and more of them are out of view             |
| `ROCK_AIM_SPREAD`     | 60°   | more rocks pass by, and fewer fly straight at the ship                  |
| `WAVE_FIRST_ROCKS`    | 3     | a harder start                                                          |
| `WAVE_MOST_ROCKS`     | 12    | a harder end: this is where the climb stops                             |
| `WAVE_LEFTOVER_ROCKS` | 2     | the next wave comes sooner, so there is less of a breath between two    |
| `ARENA_ROCKS`         | 8     | a fuller arena. The player can set it from 4 to 16                      |
| `ARENA_WAVE_GROWTH`   | 4     | a harder end in the arena                                               |
| `ARENA_LEFTOVER`      | 3/8   | the next wave of the arena comes sooner                                 |

`ROCK_RANGE` must stay larger than the view. On a 16:9 screen the corners are about 29° from the middle,
and the camera trails behind a fast ship. It also leans ahead then, and shows more in two of the corners. Rocks come in from
other sides in that time. If the range is too small the game still works, but rocks start
further out than it says.

## A game without a supply

Set `state.rockSupply = false` to place every rock yourself. Tests that need an empty world do.

The title screen has no ship. The app calls `spawnWave` and `returnLostRocks` itself, around the place
that the camera looks at.
