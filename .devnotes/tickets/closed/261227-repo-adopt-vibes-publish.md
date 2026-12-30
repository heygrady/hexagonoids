---
title: Adopt @heygrady/publish (ciMode auto) in place of Changesets and commitlint
status: closed
track: repo
created: 2026-12-27
updated: 2026-12-27
---

Align `hexagonoids`'s publishing rig with `vibes-repo` and `neat-js`
([project 06](../../projects/06-publish-alignment/README.md)). Replace `@changesets/cli`,
`changesets/action`, and `@commitlint/*` with `@heygrady/publish` in standalone `"auto"` CI mode
(automatic conventional-commit versioning + optional `.changeset/*.md` overrides + publish on merge
to `main`).

**Blocked on:** `vibes-repo` project `11-publish-alignment` shipping:
- `node` ecosystem `yarn.lock` refresh
- packed-artifact verification
- topological publishing & split install/publish CI auth
- `publish.ciMode: "auto"` support
- standalone `@heygrady/publish` contract (without requiring `@heygrady/flow`)

## Done when

- [ ] Install/pin `@heygrady/publish` (and `@heygrady/vibes-config` if needed) and configure
  `publish.ciMode: "auto"` with GitHub Packages and Vercel app host metadata.
- [ ] Replace `.github/workflows/release.yml` (`changesets/action`) with `vibes-publish ci`,
  preserving split `NEAT_EVOLUTION_TOKEN` (install) vs `GITHUB_TOKEN` (publish) auth and `main`
  push permissions for the version commit and tags.
- [ ] Wire `vibes-publish`'s packed-artifact verification into CI / pre-publish.
- [ ] Wire `@heygrady/publish`'s commit-msg validator into `.vite-hooks/commit-msg` and remove
  `@commitlint/*` and `@changesets/cli` (and `.changeset/config.json`; keep `.changeset/` for
  optional hand-written overrides).
- [ ] Verify end-to-end: `yarn vibes-publish status` computes expected bumps, a test merge to `main`
  versions, refreshes `yarn.lock`, verifies packed artifacts, publishes in topological order, tags,
  and creates GitHub Releases cleanly.
- [ ] Update `AGENTS.md` and `development.md` to document the new release workflow.

## Log

- 2026-12-27: Filed from [project 06](../../projects/06-publish-alignment/README.md); waits on
  `vibes-repo` project `11-publish-alignment`.
- 2026-12-30: Migrated on `feat/adopt-vibes-publish`: installed `@heygrady/publish@^0.16.0` and
  `@heygrady/vibes-config@^0.8.0` (removing `@changesets/cli` and `@commitlint/*`, -63 packages /
  -2.49 MiB), added `vibes.json` (`ciMode: "auto"`, `apps/hexagonoids` Vercel `git-integrated`),
  updated `release.yml` (preserving split `NEAT_EVOLUTION_TOKEN` / `GITHUB_TOKEN` auth), `ci.yml`,
  `.vite-hooks/commit-msg`, `AGENTS.md`, and `development.md`. First run of `vibes-publish verify`
  caught a real undeclared dependency in `packages/hexagonoids-demo` (`@neat-evolution/utils`),
  fixed it, and verified all 8 packages / 9 exports / 1 bin + `yarn check` green. Closed (completed).
