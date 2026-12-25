---
title: Split the longest files
status: open
track: repo
created: 2026-12-25
updated: 2026-12-25
---

Some files are longer than 450 lines. Long files are hard to read and to change safely. The longest
in each place, with their line counts:

- **`packages/hexagonoids-demo`:** `scripts/inspect-fitness.js` (777), `scripts/hyperparam-search.js`
  (704), `src/main.ts` (612), `scripts/inspect-earlystop.js` (498), `scripts/inspect-inputs.js` (471)
- **`packages/hexagonoids-environment`:** `test/evaluation/calculateFitness.test.ts` (803),
  `src/encoding/collectObservations.ts` (756), `src/scenarios/codec.ts` (549)
- **`packages/hexagonoids-engine`:** `src/features/spatial-index/index.ts` (553),
  `test/nanostores.bench.ts` (483)
- **`packages/tournament-strategy`:** `src/GlickoStrategy.ts` (678), `src/SwissTournamentStrategy.ts` (483)
- **`apps/hexagonoids/src/components`:** `hexagonoids/modes/ObserveController.tsx` (568),
  `tictactoe/SettingsPanel.tsx` (479)

Split by subject, not by length. A file about one thing can stay long.

## Done when

- [ ] Each file is split, or this ticket says why it stays whole.
- [ ] No behaviour changes, and the tests pass.

## Log

- 2026-12-25: filed.
- 2026-12-25: the move to the neat-js release deleted `algorithmRegistry.ts` and tic-tac-toe's
  `EvolutionManager.ts`, and halved `shared.ts`. No branch is in the way of the other files now.
