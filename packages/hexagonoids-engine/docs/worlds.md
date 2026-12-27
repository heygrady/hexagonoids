# Worlds

A game is on a globe, and globes differ in size. `state.world` says which one it is: `createGame({ world: worldOf('moon') })`. Without
it, a game is on Earth. The code is in `src/features/engine/world.ts`, and the catalogue in `src/features/worlds/worlds.ts`.

## Lengths stay, angles do not

**A ship, a rock and a shot have the same length and the same speed over the ground on every world.** So the game feels the same in the
hand. The engine keeps places on a ball with radius 1 and counts in angles. On a small globe the same length is a larger angle.

| Field     | What it is              | Moon | Earth | Jupiter |
| --------- | ----------------------- | ---- | ----- | ------- |
| `radius`  | of the globe            | 2.6  | 5     | 9.1     |
| `stretch` | 5 divided by the radius | 1.92 | 1     | 0.55    |
| `surface` | the ground, in Earths   | 0.27 | 1     | 3.31    |

- **Angles, speeds and ranges in `constants.ts` are those of Earth.** Multiply them by `stretch` where they are used. `angleOn` and
  `closenessOn` (its cosine) do that for a distance, and end at the other side of the globe.
- **Turning is not a length.** A ship turns as fast everywhere.
- **Collision radii are lengths.** Divide them by `radius`.
- **Amounts for the whole globe** go with `surface`. `globeRocks` stays the amount of Earth, so "Medium" is as full on every world.
- **`perWorld` keeps numbers** such as a cosine, so that nothing is worked out twice.

On Earth `stretch` and `surface` are exactly 1. So a game there is the same to the last bit as it was before there were worlds.

`world` can change between two games, and not during one. A copy of a game keeps its world.

## What pilots see

It is in lengths too: rule-based pilots (`src/features/pilot/sightings.ts`) and
[networks](../../hexagonoids-environment/docs/encoding.md#on-other-worlds). A pilot of one world can fly on any other.

## The catalogue

Jupiter is 59 times as wide as Pluto. So the real sizes are pressed together: smaller than Earth is the square root of the real
size next to Earth, and larger is the fourth root. A test compares the numbers with that rule. Which one is larger than which stays true.

| World   | Real radius | Radius | Ground, in Earths | Round it at top speed |
| ------- | ----------- | ------ | ----------------- | --------------------- |
| Pluto   | 1,188 km    | 2.2    | 0.19              | 9 s                   |
| Moon    | 1,737 km    | 2.6    | 0.27              | 10 s                  |
| Io      | 1,822 km    | 2.7    | 0.29              | 11 s                  |
| Mercury | 2,440 km    | 3.1    | 0.38              | 12 s                  |
| Titan   | 2,575 km    | 3.2    | 0.41              | 13 s                  |
| Mars    | 3,390 km    | 3.6    | 0.52              | 14 s                  |
| Venus   | 6,052 km    | 4.9    | 0.96              | 20 s                  |
| Earth   | 6,371 km    | 5      | 1                 | 20 s                  |
| Neptune | 24,622 km   | 7      | 1.96              | 28 s                  |
| Saturn  | 58,232 km   | 8.7    | 3.03              | 35 s                  |
| Jupiter | 69,911 km   | 9.1    | 3.31              | 36 s                  |

## Small worlds

Nothing reaches the other side by accident. On Pluto a shot from a ship at top speed flies 74° of the way round, and it would need
360° to come back. That takes a globe with a radius of 0.45. Besides, a ship's own shots never hit it, on any world.
