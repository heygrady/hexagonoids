---
title: Agents in observe mode play no better than random
status: closed
track: agents
created: 2026-12-25
updated: 2026-12-25
---

Observe mode trains agents while you watch. With its default method, HyperNEAT, the best agents score
less than random button presses. A visitor watches training that does not visibly work.

## The numbers

Measured on 2026-12-25, before and after agents were told the right directions
([261225-agents-bearing-drifts](../closed/261225-agents-bearing-drifts.md)). Each row is 16 training
runs from nothing, 50 generations, population 100. The best agent of each run played the same 48 games,
which it had not trained on. "±" is the spread between runs.

| Agents                    | Average score | Hits per shot | Seconds alive |
| ------------------------- | ------------- | ------------- | ------------- |
| Random buttons            | 3,105 ± 162   | 0.11          | 57            |
| HyperNEAT, old directions | 2,808 ± 550   | 0.11          | 56            |
| HyperNEAT, new directions | 2,661 ± 574   | 0.10          | 65            |
| NEAT, old directions      | 3,578 ± 1,168 | 0.17          | 73            |
| NEAT, new directions      | 3,569 ± 858   | 0.15          | 73            |

- **The right directions did not raise the score.** With either method the difference is well inside what
  luck gives (p = 0.47 and p = 0.98).
- **HyperNEAT is below random. NEAT is only just above it**: by 464 points, with a 95% range of 7 to 921.
- HyperNEAT ships do live about 8 seconds longer, which is probably not luck (p = 0.004).
- The new runs also trained on the new scenario bank, so the two changes were not measured apart.
- Random play is the average of 40 rounds of the 48 games. An earlier figure, 2,947, was one round.

To repeat it: `demo train --method <method> --iterations 50 --populationSize 100 --secondsLimit 1000000
--earlyStopPatience 50 --baseSeed <a new one for each run>`. Then load `best-<method>.json` with
`loadGenome` and play it with `simulateGame`, `{ maxTicks: 3000, dtMs: 33, useFastThrust: true }` and the
seeds `t4-heldout-0` to `t4-heldout-47`. Runs with different seeds differ a lot, so compare averages over
many of them. These numbers are from the old training library. The new one draws other random numbers, so
the same seeds now give other agents and other games.

## The inputs are good enough now

A pilot of a few fixed rules saw only what an agent sees: turn toward the nearest rock, fire when it is
ahead, never thrust. It scored **9,014** with the right directions and 2,061 with the wrong ones. So a
good score is there to be learned, and training does not find it.

## What to look at next

1. **HyperNEAT does not use directions.** With left and right swapped in the inputs, its agents scored no
   worse (3,145 against 2,661). NEAT's fell from 3,569 to 2,095, and the pilot's from 9,014 to 94. A likely
   cause, not tested: all 90 inputs lie on one line (`inputConfig` is `'line'` by default),
   with closeness, direction and speeds taking turns. HyperNEAT sets a weight from a place on that line,
   so it can hardly treat directions as one kind of thing. Try a layout that follows the eight directions.
2. **The training score rejects the best pilot.** It gives the 9,014-point pilot 0.09, because it never
   thrusts, and random buttons 0.42. The same pilot with some thrust gets 0.65 and scores 6,399.
3. **Agents do not see rocks beyond the range of a bullet**
   ([261225-agents-far-rocks-hidden](../open/261225-agents-far-rocks-hidden.md)).
4. **Try NEAT as the default of observe mode.** It is the better of the two, though not by enough to close
   this ticket.
5. When observe mode plays a saved scenario, it leaves out the bullets that were in the air
   (`applySnapshotToEngine` in `ObserveController.tsx`).

## Done when

- [x] Over at least five runs, agents from observe mode's default settings clearly beat random play in
      games they did not train on.
- [x] The numbers, and how to repeat them, are in this ticket.

## Log

- 2026-12-25: filed. Five HyperNEAT runs averaged about 2,850, and DES-HyperNEAT, another method, 2,844.
- 2026-12-25: measured again with the right directions, 16 runs a side. No better. Added the numbers and
  what to look at next. Eight runs a side were planned. HyperNEAT was slightly ahead after those, so eight
  more were added, and the lead went away.
- 2026-12-25: observe mode trains with the released neat-js. The method and its settings are the same. The
  numbers above were not measured again.
- 2026-12-25: [the training project](../../projects/03-hexagonoids-training/README.md) found the causes: the
  training score, and HyperNEAT itself, which stays far below NEAT, also with the inputs on a map of directions.
- 2026-12-25: done. Observe mode trains with NEAT and a new score. Six runs with its settings, 40 generations each,
  got 8,935 to 31,228 points in 100 whole games, on average 20,597. Random buttons get 3,016 and the rule-based
  pilot 15,575. The runs were in Node, with the same code that the page uses. How fast it goes on the page is measured
  in [261225-agents-learning-pilots](../open/261225-agents-learning-pilots.md).
