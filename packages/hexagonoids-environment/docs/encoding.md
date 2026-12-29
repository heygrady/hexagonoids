# What an agent sees and does

An agent is a small neural network. Every decision tick (30 ms, running every 33 ms engine tick) it gets 34
numbers about the game and answers with four. The code is in `src/encoding/`, and `layout.ts` says where each
number is. Agents are trained and scored at a fixed 33 ms per tick (`dtMs`), close to the engine's longest allowed step.

For a network that knows places, such as HyperNEAT, there is a map that gives each number one:
[`layout.mjs`](../../../.devnotes/projects/03-hexagonoids-training/layout.mjs).

## The idea

Picture a flat sheet that touches the globe under the ship, turned so that the ship's nose points up
the sheet. Every rock, bullet and ship is dropped straight down onto it. All the numbers are read off the
sheet, so there is no curved-surface math after that.

Dropping straight down (an orthographic projection) squeezes far things together and leaves near
things apart. That is what a pilot needs, and it costs little to compute.

## On other worlds

[Globes differ in size](../../hexagonoids-engine/docs/worlds.md), and a ship does not. So the sheet is in lengths of Home: places and speeds are
divided by the `stretch` of the world. A rock that is three ships away gives the same number everywhere, and a pilot that learned
on Home can fly on Magnus. On Home the numbers are the same to the last bit as before there were worlds.

The sheet is flat and a small globe is not. At the end of its sight a pilot on Pale takes a rock for 11% nearer than a
pilot on Home does. Near the ship, where it matters, there is no difference.

## Which way is forward

The engine's `getShipAxes(ship)` gives two arrows that lie flat on the globe under the ship: forward,
where the nose points, and right, the side that the right button turns toward. Every number below that
has a direction comes from those two arrows.

- **Never use `ship.yaw` alone as a direction.** It is measured in the ship's own frame
  (`ship.orientation`), and that frame turns against the map as the ship flies.
- **`angularVelocity` is not the way a thing moves.** It is the axis that the thing turns around. The way
  it moves is that axis crossed with its place on the globe.

Agents were once told the wrong direction to everything because of these two. So the tests in
`test/encoding/directions.test.ts` do not use the same formulas. They fire a bullet, press a button or
let a ship fly, and check that the numbers agree with what happened.

## Inputs

| Index      | What                                                                      | Range   |
| ---------- | ------------------------------------------------------------------------- | ------- |
| `0`, `1`   | the ship's own speed: to the right, and ahead. 1 is the top speed         | −1 to 1 |
| `2`–`9`    | **rocks:** how close the nearest one is, for each of 8 directions         | 0 to 1  |
| `10`–`17`  | **other ships:** the same                                                 | 0 to 1  |
| `18`–`25`  | **danger:** how soon something hits the ship, for each of 8 directions    | 0 to 1  |
| `26`, `27` | **sights for rocks:** how far to turn, and whether a shot fired now hits  | −1 to 1 |
| `28`, `29` | **sights for ships:** the same                                            | −1 to 1 |
| `30`       | **burst:** remaining burst reserve for the player's gun                   | 0 to 1  |
| `31`, `32` | **sights for small rocks (fuel):** turn and whether a shot fired now hits | −1 to 1 |
| `33`       | **threat aim:** max alignment of an enemy ship's nose toward us in range  | 0 to 1  |

In a game alone the numbers for other ships are all 0. So one network fits every mode.

- **Closeness** is 1 when the two touch. For a rock it is 0 as far away as a bullet flies, about 16°. For a ship
  it is 0 a quarter of the globe away: ships are few, and an agent that hunts has to know which way to go.
- **Danger** is 1 when the crash is now, and 0 when there is none within 3 seconds, if both fly on as they do. A
  thing that passes close by counts too, but less. Rocks, ships and incoming shots of other ships share these numbers.
- **How far to turn** is in half turns: 0 is ahead, 0.5 right, −0.5 left. It is for the nearest rock or ship, and it leads:
  it is where to shoot to hit something that flies on.
- **Whether a shot hits** is 1 for a hit, and falls to 0 for a shot that misses by 4° or cannot reach. It is for
  whichever one is best to hit.
- **Sights for small rocks** track only `ROCK_SMALL_SIZE` rocks, giving agents direct Burst Reserve refueling sights.
- **Threat aim** is the maximum alignment across visible enemy ships within `ARENA_GUN_RANGE` of how directly the
  enemy's nose points at our ship (1 when aimed straight at us, falling to 0 at 15° off).
- An agent sees rocks up to about 29° away. Rocks [come in](../../hexagonoids-engine/docs/rocks.md) from a little
  further out, at 32°. The far ones count for danger and for the sights.
- A ship that has just come back is left out while it blinks, because nothing can hit it. Shots of other ships
  count for danger, up to the rock sight range.

### The eight directions

Each is 45° wide. Direction 0 starts directly behind the ship, and the numbers go clockwise. So none is centred
on the nose: 3 is just left of ahead and 4 is just right of it. The mirror pairs are 0 and 7, 1 and 6,
2 and 5, 3 and 4.

## Hands

An agent's hands are about as slow as a person's. `createNeatAgent` holds them, and everything uses it: training,
the exam, observe mode, and the arena through `createNetworkPilot`. So an agent flies with the hands that it
learned with.

- It looks and decides every `DECISION_PERIOD` (30 ms, so every 33 ms engine tick and every 2nd 60 Hz frame) and
  applies the keys immediately with no key-hold lag.
- It shoots using the engine's Burst Reserve directly (`shotPause: 0`, no `gunHeat`), and aims without an artificial
  blindfold (`aimError: 0`, `PILOT_HANDS`). Every pilot and human shares the same gun rules.
- When it gets a new ship, it lets go of all keys.

## Outputs

`[thrust, fire, left, right]`. A button is pressed when its number is above 0.5. The bar used to be 0.75, and with 0.5
miners make 45% more points for each ship. If left and right are both
pressed, the stronger one wins. See `decodeOutputs.ts`.

## Why it is this way

- **Judgements, not measurements.** Agents used to get 122 numbers: places and speeds of the nearest rocks, of
  their own bullets and of ships. To see whether a rock will hit takes a product and a division of those, and a
  small network cannot do that. So agents did not get out of the way of anything. A person sees it at a glance, so
  now the numbers say it.
- **Few numbers.** Each input adds four links, and evolution has to find a weight for every one. With 30
  numbers, agents make more than twice the points for each ship in the same time
  ([the study](../../../.devnotes/projects/03-hexagonoids-training/README.md)). Input `30` adds the gun's burst reserve
  so pilots can pace shots with the same meter players see.
- **Nothing depends on the last tick.**
- **Left out on purpose:** the lives left.

## Score

An agent is trained for one of three goals, and its score is in points of the game:
[what a pilot is rewarded for](goals.md).
