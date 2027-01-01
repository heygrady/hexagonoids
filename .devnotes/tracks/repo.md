# Track: repo

**Purpose:** a repo that is easy to work in, release and host. **Status:** active.

## Scope

The tools and their settings, releases, hosting, file upkeep across packages, and these notes.

Read first: [AGENTS.md](../../AGENTS.md) and [development.md](../../development.md).

Code: everything at the root, `packages/template-ts`, `packages/telemetry`, `packages/astro-telemetry`, `apps/hexagonoids/astro.config.js` and
`apps/hexagonoids/public`.

## Now

- Adopted vibes-repo shared hot PR branch + fat-branch workflow on `feat/adopt-vibes-publish`:
  added `@heygrady/flow`, `@heygrady/repo-doctor`, and `@heygrady/vibes-repo-skills` (linked into
  `.agents/skills/`), switched `vibes.json` to `publish.ciMode: "pr-version"` with `release.yml`
  gated on `**/CHANGELOG.md`, and cleaned up 6 stale worktrees + 84 merged local branches.
- Migrated publishing to `@heygrady/publish@0.16.0` on `feat/adopt-vibes-publish`
  ([project 06](../projects/06-publish-alignment/README.md),
  [261227-repo-adopt-vibes-publish](../tickets/closed/261227-repo-adopt-vibes-publish.md)); retired
  Changesets and `@commitlint/*` and fixed undeclared `@neat-evolution/utils` in `hexagonoids-demo`.
- Play sessions on this computer leave a record, and `yarn telemetry` reads it
  ([261226-repo-telemetry](../tickets/closed/261226-repo-telemetry.md)).
- The move to Vite+, one tool for formatting, linting, tests and builds, is in
  [pull request 26](https://github.com/heygrady/hexagonoids/pull/26).
- The home page no longer downloads the training data
  ([261225-repo-smaller-home-page](../tickets/closed/261225-repo-smaller-home-page.md)).
- The app files that nothing imported are gone
  ([261225-repo-unused-files](../tickets/closed/261225-repo-unused-files.md)).
- Nothing in the repo uses Babylon.js any more, and `packages/h3-babylon` is gone
  ([261225-repo-babylon-cleanup](../tickets/closed/261225-repo-babylon-cleanup.md)).

## Proven, not yet integrated

- None.

## Backlog

- [261225-repo-favicon](../tickets/open/261225-repo-favicon.md)
- [261225-repo-old-mode-redirects](../tickets/open/261225-repo-old-mode-redirects.md)
- [261225-repo-oversized-files](../tickets/open/261225-repo-oversized-files.md)
- [261225-repo-node-crashes](../tickets/open/261225-repo-node-crashes.md)
