# Worlds

A game is on a globe, and globes differ in size. `state.world` says which one it is: `createGame({ world: worldOf('pale') })`. Without
it, a game is on Home. The code is in `src/features/engine/world.ts`, and the catalogue in `src/features/worlds/worlds.ts`.

## Lengths stay, angles do not

**A ship, a rock and a shot have the same length and the same speed over the ground on every world.** So the game feels the same in the
hand. The engine keeps places on a ball with radius 1 and counts in angles. On a small globe the same length is a larger angle.

| Field     | What it is              | Pale | Home  | Magnus  |
| --------- | ----------------------- | ---- | ----- | ------- |
| `radius`  | of the globe            | 2.6  | 5     | 9.1     |
| `stretch` | 5 divided by the radius | 1.92 | 1     | 0.55    |
| `surface` | next to that of Home    | 0.27 | 1     | 3.31    |

- **Angles, speeds and ranges in `constants.ts` are those of Home.** Multiply them by `stretch` where they are used. `angleOn` and
  `closenessOn` (its cosine) do that for a distance, and end at the other side of the globe.
- **Turning is not a length.** A ship turns as fast everywhere.
- **Collision radii are lengths.** Divide them by `radius`.
- **Amounts for the whole globe** go with `surface`. `globeRocks` stays the amount of Home, so "Medium" is as full on every world.
- **`perWorld` keeps numbers** such as a cosine, so that nothing is worked out twice.

On Home `stretch` and `surface` are exactly 1. So a game there is the same to the last bit as it was before there were worlds.

`world` can change between two games, and not during one. A copy of a game keeps its world.

## What pilots see

It is in lengths too: rule-based pilots (`src/features/pilot/sightings.ts`) and
[networks](../../hexagonoids-environment/docs/encoding.md#on-other-worlds). A pilot of one world can fly on any other.

`from` of a player can say which world a pilot is from. The engine only keeps it.

## The catalogue

It is a solar system of our own, with hints of the real one. The names, ids and sizes are in one table, `WORLDS`. Which of the real
bodies is larger than which is true here too, but the sizes are pressed together. Nobody could play on both Pluto and Jupiter.

| World  | Like     | Radius | Ground, next to Home | Round it at top speed |
| ------ | -------- | ------ | -------------------- | --------------------- |
| Ultima | Pluto    | 2.2    | 0.19                 | 9 s                   |
| Pale   | the Moon | 2.6    | 0.27                 | 10 s                  |
| Brim   | Io       | 2.7    | 0.29                 | 11 s                  |
| Cinder | Mercury  | 3.1    | 0.38                 | 12 s                  |
| Amber  | Titan    | 3.2    | 0.41                 | 13 s                  |
| Rust   | Mars     | 3.6    | 0.52                 | 14 s                  |
| Haze   | Venus    | 4.9    | 0.96                 | 20 s                  |
| Home   | Earth    | 5      | 1                    | 20 s                  |
| Deep   | Neptune  | 7      | 1.96                 | 28 s                  |
| Halo   | Saturn   | 8.7    | 3.03                 | 35 s                  |
| Magnus | Jupiter  | 9.1    | 3.31                 | 36 s                  |

## Small worlds

Nothing reaches the other side by accident. On Ultima a shot from a ship at top speed flies 74° of the way round, and it would need
360° to come back. That takes a globe with a radius of 0.45. Besides, a ship's own shots never hit it, on any world.
