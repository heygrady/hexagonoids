# What an agent sees, does and scores

An agent is a small neural network. Every tick it gets 90 numbers about the game and answers with
four. The code is in `src/encoding/`, and the counts are in `encodingPresets.ts`. Agents are trained
and scored at a fixed 33 ms per tick (`dtMs`), close to the engine's longest allowed step.

For a network that knows places, such as HyperNEAT, there is a map that gives each number one:
[`layout.mjs`](../../../.devnotes/projects/03-hexagonoids-training/layout.mjs).

## The idea

Picture a flat sheet that touches the globe under the ship, turned so that the ship's nose points up
the sheet. Every rock and bullet is dropped straight down onto it. All the numbers are read off the
sheet, so there is no curved-surface math after that.

Dropping straight down (an orthographic projection) squeezes far things together and leaves near
things apart. That is what a pilot needs, and it costs little to compute.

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

| Index     | What                                                                                     |
| --------- | ---------------------------------------------------------------------------------------- |
| `0`, `1`  | the ship's own speed: to the right, and forward                                          |
| `2`–`65`  | rocks: 8 directions, the 2 nearest rocks in each, 4 numbers for each rock, nearest first |
| `66`–`89` | the ship's own bullets: 6 slots, 4 numbers for each, oldest first                        |

The four numbers for a rock or a bullet:

| Number                   | Range   | Meaning                                                            |
| ------------------------ | ------- | ------------------------------------------------------------------ |
| `proximity`              | −1 to 1 | 1: touching. 0: as far as a bullet flies. −1: a quarter globe away |
| `bearing`                | −1 to 1 | 0: ahead. 0.5: right. −0.5: left. 1 or −1: behind                  |
| `velocityX`, `velocityY` | −1 to 1 | how fast it moves across the sheet: to the right, and forward      |

An empty slot is four zeros.

- **Proximity** measures from edge to edge, so the sizes of the ship and the rock are taken off.
- **Speeds** are divided by the fastest possible speed (`MAX_SPEED` for the ship, `MAX_CLOSING_SPEED`
  for the rest) and cut off at ±1.
- **The sheet moves with the ship**, so its speed is already taken off. A bullet flying ahead reads the
  same from a ship at rest and from a fast one.

### The eight directions

Each direction, called a cone in the code, is 45° wide. Cone 0 starts directly behind the ship, and
the numbers go clockwise. So no cone is centred on the nose: cone 3 is just left of ahead and cone 4 is
just right of it. The mirror pairs are 0 and 7, 1 and 6, 2 and 5, 3 and 4.

### How far an agent sees

A ship sees rocks up to `SOI_ANGULAR_RADIUS` away, about 29° around the globe. Rocks
[come in](../../hexagonoids-engine/docs/rocks.md) from a little further out, at 32°.

An agent also remembers. A rock it has seen can fill an empty slot after it leaves that range, until
the rock is destroyed or is a quarter of the globe away.

**Known fault:** today an agent sees nothing past the range of a bullet, about 16°, and its memory is
never used. An empty slot holds 0, and a rock beyond that range has a proximity below 0, so it counts as
further away than nothing and is left out. The ticket is
[261225-agents-far-rocks-hidden](../../../.devnotes/tickets/open/261225-agents-far-rocks-hidden.md).

## Outputs

`[thrust, fire, left, right]`. A button is pressed when its number is above 0.75. The bar is high so
that a new, random network does not hold its buttons down all the time. If left and right are both
pressed, the stronger one wins. See `decodeOutputs.ts`.

## Why it is this way

- **Relative speed.** If a rock and the ship move together, the number is zero: no crash is coming. The
  network does not have to subtract.
- **Nothing depends on the last tick**, except the list of rocks already seen. An earlier version
  compared distances between ticks, and it was blind on the first one.
- **Left out on purpose:** the gun's cooldown, the lives left and random noise. The engine already
  limits the gun, and the others did not help an agent choose its next move.

## Score

**The points that the first ship makes until it crashes**, on average over 8 games. Nothing else. All
networks of a generation play the same games, and the next generation plays others. The code is
`src/HexagonoidsEnvironment.ts`.

The score used to be a mix of rocks, accuracy and survival, times four factors that punished one-sided use
of the buttons. It also came from saved moments and short exercises. That score gave random buttons as much
as a pilot with five times the points, so agents did not learn to play
([the study](../../../.devnotes/projects/03-hexagonoids-training/README.md)). If agents should fly in another
way, change what gives points. Do not put a factor on top.

One flight is mostly luck, so never judge an agent by its training score. `demo exam` in
[`@heygrady/hexagonoids-demo`](../../hexagonoids-demo/README.md) plays whole games for that.
