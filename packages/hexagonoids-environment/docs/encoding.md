# What an agent sees, does and scores

An agent is a small neural network. Ten times a second it gets 30 numbers about the game and answers with
four. The code is in `src/encoding/`, and `layout.ts` says where each number is. Agents are trained
and scored at a fixed 33 ms per tick (`dtMs`), close to the engine's longest allowed step.

For a network that knows places, such as HyperNEAT, there is a map that gives each number one:
[`layout.mjs`](../../../.devnotes/projects/03-hexagonoids-training/layout.mjs).

## The idea

Picture a flat sheet that touches the globe under the ship, turned so that the ship's nose points up
the sheet. Every rock, bullet and ship is dropped straight down onto it. All the numbers are read off the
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

| Index      | What                                                                      | Range   |
| ---------- | ------------------------------------------------------------------------- | ------- |
| `0`, `1`   | the ship's own speed: to the right, and ahead. 1 is the top speed         | −1 to 1 |
| `2`–`9`    | **rocks:** how close the nearest one is, for each of 8 directions         | 0 to 1  |
| `10`–`17`  | **other ships:** the same                                                 | 0 to 1  |
| `18`–`25`  | **danger:** how soon something hits the ship, for each of 8 directions    | 0 to 1  |
| `26`, `27` | **sights for rocks:** how far to turn, and whether a shot fired now hits  | −1 to 1 |
| `28`, `29` | **sights for ships:** the same                                            | −1 to 1 |

In a game alone the numbers for other ships are all 0. So one network fits every mode.

- **Closeness** is 1 when the two touch. For a rock it is 0 as far away as a bullet flies, about 16°. For a ship
  it is 0 a quarter of the globe away: ships are few, and an agent that hunts has to know which way to go.
- **Danger** is 1 when the crash is now, and 0 when there is none within 3 seconds, if both fly on as they do. A
  thing that passes close by counts too, but less. Rocks and ships share these numbers.
- **How far to turn** is in half turns: 0 is ahead, 0.5 right, −0.5 left. It is for the nearest rock or ship, and it leads:
  it is where to shoot to hit something that flies on.
- **Whether a shot hits** is 1 for a hit, and falls to 0 for a shot that misses by 15° or cannot reach. It is for
  whichever one is best to hit.
- An agent sees rocks up to about 29° away. Rocks [come in](../../hexagonoids-engine/docs/rocks.md) from a little
  further out, at 32°. The far ones count for danger and for the sights.
- A ship that has just come back is left out while it blinks, because nothing can hit it. Shots of other ships are
  not shown.

### The eight directions

Each is 45° wide. Direction 0 starts directly behind the ship, and the numbers go clockwise. So none is centred
on the nose: 3 is just left of ahead and 4 is just right of it. The mirror pairs are 0 and 7, 1 and 6,
2 and 5, 3 and 4.

## Hands

An agent's hands are about as slow as a person's. `createNeatAgent` holds them, and everything uses it: training,
the exam, observe mode, and the arena through `createNetworkPilot`. So an agent flies with the hands that it
learned with.

- It looks and decides ten times a second (`DECISION_PERIOD`), and the keys follow one decision later, 100 to
  165 ms after the look.
- It shoots at most once in 1.2 seconds, and its aim at a ship is up to 12° off, in the same way for 0.6 seconds
  (`PILOT_HANDS`). With the ship's own trigger, four agents shoot down a person every few seconds.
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
  ([the study](../../../.devnotes/projects/03-hexagonoids-training/README.md)).
- **Nothing depends on the last tick.**
- **Left out on purpose:** the gun's cooldown and the lives left.

## Score

An agent is trained for one of three goals. A flight is scored in points of the game, from the start to the first
crash, and the score of a network is the average of 8 flights. All networks of a generation play the same games,
and the next generation plays others. The code is `src/evaluation/goals.ts`.

| Goal           | Flies in                 | A rock     | A ship      | A second near ships | Counts in full from |
| -------------- | ------------------------ | ---------- | ----------- | ------------------- | ------------------- |
| **hunter**     | the arena, with 2 others | a tenth    | 1000 points | 30 points           | 30 seconds          |
| **miner**      | Play, alone              | its points | nothing     | nothing             | 60 seconds          |
| **generalist** | the arena, with 2 others | its points | 1000 points | 60 points           | 30 seconds          |

The others in the arena are rule-based pilots, and one of them has the place of the person. All rules of
[the arena](../../hexagonoids-engine/docs/arena.md) hold in training too: what the agent fires far from that one does it no
harm. A flight starts anywhere, in any direction and with up to half of the top speed (`startSpeed` of `simulateGame`), so an
agent has to fly from the first second.

A second pays when the ship moves and another ship is within 14°. If every second paid, agents would learn to stay
away from the others, where they live longest.

**Flying in a natural way is a part of every goal**, in four ways:

- A hit counts in full only when the ship flies at a fifth of its top speed or more. Below that it counts for less, and
  for nothing at rest.
- All hits count in full only when the ship is in motion for six tenths of the flight. Without this, some agents wait for
  rocks, and move only to shoot.
- All hits count in full only when three in ten shots hit. With one in ten, they count for a third.
- All hits count in full only when the ship lasts for the time in the last column. Half the time makes it a half.

Without the first three, the best agent is a gun that turns on the spot and never stops firing. The last one, and the pay for
each second, keep an agent from flying straight at everything, because one ship shot down is worth so much.

Take care when you add another factor. The score used to have four, for one-sided use of the buttons, and it gave random
buttons as much as a pilot with five times the points
([the study](../../../.devnotes/projects/03-hexagonoids-training/README.md)). So first measure what good and bad
pilots get.

One flight is mostly luck, so never judge an agent by its training score. `demo exam` in
[`@heygrady/hexagonoids-demo`](../../hexagonoids-demo/README.md) plays whole games for that.
