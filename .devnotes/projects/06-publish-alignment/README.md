# Project 06: Align Publishing with `vibes-repo` and `neat-js`

**Goal:** Retire the repo-specific `@changesets/cli` + `changesets/action` + `@commitlint/*`
publishing rig and adopt `@heygrady/publish` from `vibes-repo` in `"auto"` CI mode (automatic
versioning from conventional commits + optional `.changeset/*.md` overrides + publish on merge to
`main`).

**Status:** planned (2026-12-27). Blocked on `vibes-repo` project `11-publish-alignment` shipping
the required improvements first.

## Why

`hexagonoids`, `neat-js`, and `vibes-repo` currently maintain three separate publishing rigs:
`hexagonoids` uses Changesets (manual `yarn changeset` files + Version PRs), `neat-js` uses
Beachball (manual `workflow_dispatch` + custom change-file generator), and `vibes-repo` uses
`@heygrady/publish` (git-history conventional commits + `.changeset/*.md` overrides).

Aligning on `@heygrady/publish` gives `hexagonoids`:
- Automatic versioning from conventional commits (path-based, proper `0.x` breaking-change
  semantics, transitive `workspace:` dependent patch cascades) with `.changeset/*.md` kept as an
  optional override for `1.0.0` promotions or custom release notes.
- Single-step publish on merge to `main` (`publish.ciMode: "auto"`), eliminating the two-PR
  Changesets Version PR dance.
- Packed-artifact verification (ported from `neat-js` into `vibes-repo`) before publishing.
- One strict Conventional Commits parser shared between the commit-msg hook and the versioner,
  retiring three `@commitlint/*` devDependencies.

## What `hexagonoids` Contributes Back to `vibes-repo`

Before migrating `hexagonoids`, two patterns it already does well are being ported into
`vibes-repo` (project `11-publish-alignment`):

1. **Split install vs. publish registry auth in `release.yml`:** `hexagonoids` installs
   `@neat-evolution/*` from GitHub Packages with `NEAT_EVOLUTION_TOKEN` (`read:packages`) and
   publishes `@heygrady/*` with `GITHUB_TOKEN` (`packages: write`).
2. **`yarn.lock` refresh on version bumps:** `hexagonoids`'s `version` script refreshes `yarn.lock`
   with `YARN_ENABLE_IMMUTABLE_INSTALLS=false`; `@heygrady/publish`'s `node` ecosystem adapter is
   getting the same `lockfile` hook that `uv` already has.

## Plan

1. Wait for `vibes-repo` project `11-publish-alignment` tickets to ship and publish updated
   `@heygrady/publish` (and `@heygrady/vibes-config` / `@heygrady/git-hooks`).
2. Execute [261227-repo-adopt-vibes-publish](../../tickets/open/261227-repo-adopt-vibes-publish.md)
   in `hexagonoids`.

## Companion Projects

- `vibes-repo` (owner): `.devnotes/projects/11-publish-alignment/README.md`
- `neat-js`: `.devnotes/projects/02-publish-alignment/README.md`
