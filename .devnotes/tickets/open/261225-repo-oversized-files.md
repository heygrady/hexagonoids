---
title: Split the longest files
status: open
track: repo
created: 2026-12-25
updated: 2026-12-25
---

Some files are longer than 450 lines. Long files are hard to read and to change safely. The longest
in each place, with their line counts:

- **`packages/hexagonoids-engine`:** `test/nanostores.bench.ts` (483)
- **`apps/hexagonoids/src/components`:** `tictactoe/SettingsPanel.tsx` (479)

Split by subject, not by length. A file about one thing can stay long.

## Done when

- [ ] Each file is split, or this ticket says why it stays whole.
- [ ] No behaviour changes, and the tests pass.

## Log

- 2026-12-25: filed.
- 2026-12-25: the move to the neat-js release deleted `algorithmRegistry.ts` and tic-tac-toe's
  `EvolutionManager.ts`, and halved `shared.ts`. No branch is in the way of the other files now.
- 2026-12-25: seven more files of the list are gone or short, because the training score got much simpler. The last one of
  `hexagonoids-environment` went with the new inputs.
- 2026-12-25: the new tournament replaced both long files of `packages/tournament-strategy`.
- 2026-12-25: the longest one, `spatial-index/index.ts`, is gone. Nothing needed it.
