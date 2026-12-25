---
"@heygrady/hexagonoids-demo": minor
"@heygrady/hexagonoids-environment": minor
"@heygrady/hexagonoids-app": minor
---

Agents now learn from one number: the points that they make until their first crash, on average over 8 flights. The old score gave random buttons as much as a pilot with five times the points. Its four gates, the saved scenarios and the curriculum are gone, and with them the profiles, the lab, `demo baseline`, `demo scenarios`, `demo lab` and most options of `demo train`. Observe mode trains with NEAT and plays whole games only.

`createTraining` takes its options directly: `method`, `populationSize`, `games` and `maxTicks`. `HexagonoidsEnvironment` takes `games` and `maxTicks`. `simulateGame` gives `GameMetrics`, and `spareShips: 0` ends a game at the first crash. The rule-based pilot of the arena takes part in `demo exam`.
