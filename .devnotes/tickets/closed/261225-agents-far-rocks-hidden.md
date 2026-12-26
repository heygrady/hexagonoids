---
title: Agents do not see rocks beyond the range of a bullet
status: closed
track: agents
created: 2026-12-25
updated: 2026-12-25
---

An agent should see rocks up to about 29° away, and remember them after that. In fact it sees nothing
beyond about 16°, which is as far as a bullet flies. A rock that flies at the ship appears late, and the
list of remembered rocks is kept up to date on every tick and never used.

**Cause.** In `insertConeHit` (`packages/hexagonoids-environment/src/encoding/collectObservations.ts`) a
rock takes a slot if its `proximity` is greater than the slot's. An empty slot holds 0. Beyond bullet
range `proximity` is below 0, so the rock loses to an empty slot. It has been like this since the agents
got two rocks for each direction (commit b0e0bfb).

This is not the direction fault in
[261225-agents-bearing-drifts](../closed/261225-agents-bearing-drifts.md). It was found while testing
that fix, and it was left alone so that the two can be measured apart.

## Done when

- [x] A rock at 25° counts: agents see the danger, and where to aim.
- [x] Training is compared before and after, over at least eight runs a side.
- [x] The known-fault note is gone from the environment's
      [encoding](../../../packages/hexagonoids-environment/docs/encoding.md) page.

## Log

- 2026-12-25: found and filed.
- 2026-12-25: training was compared before and after, 12 runs a side, in
  [the training project](../../projects/03-hexagonoids-training/README.md). Seeing far rocks gave no more points:
  15,540 without, 12,527 with a closeness below 0 (p = 0.06), and 13,814 with a closeness from 1 to 0 (p = 0.32).
- 2026-12-25: done with [the new inputs](../open/261225-agents-learning-pilots.md). `collectObservations.ts` is gone. Rocks up to
  29° away count for the danger and for the sights, and closeness ends at the range of a bullet on purpose. There is no
  memory of rocks any more, because nothing used it.
