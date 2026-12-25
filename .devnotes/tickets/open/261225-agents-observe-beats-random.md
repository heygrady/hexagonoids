---
title: Agents in observe mode play no better than random
status: open
track: agents
created: 2026-12-25
updated: 2026-12-25
---

Observe mode trains agents while you watch. Over five training runs with the default method, HyperNEAT,
the best agents averaged about 2,850 points in 48 games that they had not trained on. Pressing buttons at
random averaged 2,947. A visitor watches training that does not visibly work.

What is known:

- Agents were told the wrong direction to every rock when this was measured. That is fixed
  ([261225-agents-bearing-drifts](../closed/261225-agents-bearing-drifts.md)). Measure again.
- DES-HyperNEAT, another method, scored about the same: 2,844.
- The score rewards firing all the time.
- Two runs with the same seed do not give the same agents, so one run proves little. Compare averages.
- When observe mode plays a saved scenario, it leaves out the bullets that were in the air
  (`applySnapshotToEngine` in `ObserveController.tsx`).

## Done when

- [ ] Over at least five runs, agents from observe mode's default settings clearly beat random play in
      games they did not train on.
- [ ] The numbers, and how to repeat them, are in this ticket.

## Log

- 2026-12-25: filed with the numbers above.
