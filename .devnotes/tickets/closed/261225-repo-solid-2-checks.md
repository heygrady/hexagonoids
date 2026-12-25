---
title: Check the Solid code against Solid 2's own guides
status: closed
track: repo
created: 2026-12-25
updated: 2026-12-25
---

The move to Solid 2 was done without the guides that Solid 2 ships in `node_modules`, and the tests ran
its production build, which reports no mistakes.

## Done when

- [x] No page reports a Solid diagnostic in the development build.
- [x] Nothing hides one: no `untrack`, `ownedWrite` or `runWithOwner(null, …)`.
- [x] A diagnostic fails the test that caused it.
- [x] `eslint-plugin-solid` runs with the linter.
- [x] AGENTS.md points at the guides.

## Log

- 2026-12-25: The pages were quiet, but only because the upgrade had hidden four mistakes: two components
  that changed state while they were created, and two props that were read once. Fixed them.
- 2026-12-25: Done. The entity hooks turned out to be stale, which is older than this:
  [261225-game-entity-hooks](../open/261225-game-entity-hooks.md).
