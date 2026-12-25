---
title: Split the longest files
status: open
track: repo
created: 2026-12-25
updated: 2026-12-25
---

Seventeen files are longer than 450 lines. Long files are hard to read and to change safely. The longest
in each place, with their line counts:

- **`packages/hexagonoids-demo`:** `scripts/inspect-fitness.js` (826), `scripts/hyperparam-search.js`
  (706), `src/main.ts` (620), `src/algorithmRegistry.ts` (587), `scripts/inspect-earlystop.js` (525),
  `scripts/inspect-inputs.js` (471)
- **`packages/hexagonoids-environment`:** `test/evaluation/calculateFitness.test.ts` (803),
  `src/encoding/collectObservations.ts` (756), `src/scenarios/codec.ts` (549)
- **`packages/hexagonoids-engine`:** `src/features/spatial-index/index.ts` (553),
  `test/nanostores.bench.ts` (483)
- **`packages/tournament-strategy`:** `src/GlickoStrategy.ts` (678), `src/SwissTournamentStrategy.ts` (483)
- **`packages/tictactoe-demo`:** `src/EvolutionManager.ts` (463)
- **`apps/hexagonoids/src/components`:** `tictactoe/stores/game/actions/shared.ts` (754),
  `hexagonoids/modes/ObserveController.tsx` (572), `tictactoe/SettingsPanel.tsx` (486)

The `feat/lamarkian` branch rewrites much of the demo, environment and engine code. Leave those files
until it lands ([261225-agents-neat-js-release](261225-agents-neat-js-release.md)). Start with the
tic-tac-toe and tournament files.

Split by subject, not by length. A file about one thing can stay long.

## Done when

- [ ] Each file is split, or this ticket says why it stays whole.
- [ ] No behaviour changes, and the tests pass.

## Log

- 2026-12-25: filed.
