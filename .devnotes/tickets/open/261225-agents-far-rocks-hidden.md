---
title: Agents do not see rocks beyond the range of a bullet
status: open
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

A fix changes what agents see. So it needs new agents and a new scenario bank, as in
[the bank's docs](../../../packages/hexagonoids-demo/docs/scenario-bank.md).

## Done when

- [ ] A test puts a rock at 25° and reads its direction, and a proximity below 0.
- [ ] A test moves a rock out of sight and still reads its direction.
- [ ] The scenario bank is built again.
- [ ] Training is compared before and after, over at least eight runs a side.
- [ ] The known-fault note is gone from the environment's
      [encoding](../../../packages/hexagonoids-environment/docs/encoding.md) page.

## Log

- 2026-12-25: found and filed.
- 2026-12-25: training was compared before and after, 12 runs a side, in
  [the training project](../../projects/03-hexagonoids-training/README.md). Seeing far rocks gave no more points:
  15,540 without, 12,527 with a closeness below 0 (p = 0.06), and 13,814 with a closeness from 1 to 0 (p = 0.32).
