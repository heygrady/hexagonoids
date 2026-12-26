---
title: A companion pilot that learns while you play
status: parked
track: agents
created: 2026-12-25
updated: 2026-12-25
---

Reopen: when there is a better measure of natural play.

A stretch goal. A second ship flies beside the player, competes for the same rocks, and learns while the
game goes on. It would run on neat-js, like the other agents.

Known limits:

- The score rewards odd-looking play, and agents have found strategies that no person would use. A
  companion has to look like a pilot, so it needs a measure of natural play first.
- Agents do not beat random play yet
  ([261225-agents-observe-beats-random](../closed/261225-agents-observe-beats-random.md)).
- The engine keeps players, ships and input by player, so it can hold two. Outside
  [the arena](../../../packages/hexagonoids-engine/docs/arena.md) ships pass through each other.

## Done when

- [ ] A second ship plays in the same game, and looks like someone is flying it.
- [ ] It gets better while you play.
- [ ] The game still runs smoothly.

## Log

- 2026-12-25: filed and parked by the owner.
