---
title: Agents see rocks in the wrong direction
status: closed
track: agents
created: 2026-12-25
updated: 2026-12-25
---

An agent is told where each rock is, measured from the ship's nose. That direction is wrong. It starts
half a turn off, and the error changes as the ship flies, so a network cannot just learn to turn it
around. Aiming and dodging both depend on it.

**Cause.** The engine measures `ship.yaw`, the way the ship points, from the ship's own frame. That frame
is carried along as the ship moves over the globe (`ship.orientation`). The environment reads the same
number as if it were measured from east on the map, in `yawToBearing` and `buildLocalBasisFromCenter`.
A new ship's frame lines up with the map, but it turns against the map as the ship flies. That is the
changing part of the error. `buildLocalBasisFromCenter` also has east pointing west and north pointing
south, which is the half turn at the start.

**Measured on 2026-12-25**, with five seeds and a ship that only flies forward. A still rock was put
straight ahead of the nose, and the `bearing` input was read. It should be 0°.

| Ticks of flight | Direction the agent is told  |
| --------------- | ---------------------------- |
| 0               | 180°, straight behind        |
| 120             | 123° to 172°, left or right  |
| 480             | 121° to 172°, the other side |

**The same mistake in two more places:**

- **Speeds are a quarter turn off.** The engine's `angularVelocity` is the axis that a thing turns
  around, not the way it moves. The inputs use it as the way it moves. A bullet flying straight ahead of a
  new ship reads −0.72 to the right and 0 forward.
- **Saved scenarios turn the ship.** A snapshot saves the yaw but not the frame. After 120 ticks of
  flight, the restored ship pointed 8° to 57° away from where it had pointed. So a moment saved just
  before a hit may no longer be aimed at the rock.

How much this costs the agents has not been measured. It may be a large part of
[261225-agents-observe-beats-random](../open/261225-agents-observe-beats-random.md). The `feat/lamarkian` branch
has the same code, so plan the fix together with
[261225-agents-neat-js-release](../open/261225-agents-neat-js-release.md).

A fix changes what every input means. Agents trained before it are of no use after it, and the scenario
bank must be built again, because its groups and its ship directions come from the old numbers.

## Done when

- [x] A test puts a rock ahead, right, behind and left of the nose, before and after a long flight, and
      reads 0, 0.5, ±1 and −0.5.
- [x] A test checks that something flying ahead has a forward speed and no sideways speed.
- [x] A test saves and restores a ship that has flown, and it points the same way.
- [x] The scenario bank is built again with new agents.
- [x] The known-fault notes are gone from the environment's
      [encoding](../../../packages/hexagonoids-environment/docs/encoding.md) and
      [scenarios](../../../packages/hexagonoids-environment/docs/scenarios.md) pages.

## Log

- 2026-12-25: found while checking the encoding notes against the code. Filed; no code changed.
- 2026-12-25: fixed. The engine's `getShipAxes(ship)` is now the one place that says which way is forward
  and right. The inputs, the curriculum, and saving and restoring a scenario all use it. The second frame
  is deleted. Most of the new tests get the truth from the game: where a bullet flies, where thrust moves
  the ship, which side the right button turns to. 60 of them failed on the old code. The game itself did
  not change: random play scores the same in all 48 test games. A tick of `simulateGame` takes about
  3% longer.
- 2026-12-25: built the bank again, with agents trained from nothing on the new code. The bank has a new
  form, `compact-v6`, that keeps the ship's frame, and older forms are refused. How:
  [the bank's docs](../../../packages/hexagonoids-demo/docs/scenario-bank.md).
- 2026-12-25: done. What it did for the agents is in
  [261225-agents-observe-beats-random](../open/261225-agents-observe-beats-random.md). The same fix is
  still to do on the `feat/lamarkian` branch, and
  [261225-agents-neat-js-release](../open/261225-agents-neat-js-release.md) says so.
