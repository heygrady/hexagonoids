# Development Guide

How to set up, change, release and host this repo. [AGENTS.md](AGENTS.md) lists every command and
what each package owns.

## Setup

1.  **Node and Yarn.** `.node-version` pins Node. Yarn itself is in the repo (`.yarn/releases`), so
    any `yarn` command on your machine starts the right version. [Vite+](https://viteplus.dev) can
    manage both:

    ```bash
    curl -fsSL https://vite.plus | VP_NODE_MANAGER=yes VP_YARN_MANAGER=yes bash
    vp env current
    ```

2.  **A token for GitHub Packages.** The `@neat-evolution` packages come from there, and the
    registry wants a token even to read. Create a GitHub personal access token (classic) with
    `read:packages`, and save it in `~/.yarnrc.yml`, not in this repo:

    ```yaml
    npmRegistries:
      "https://npm.pkg.github.com/":
        npmAuthToken: "<token>"
    ```

3.  **Dependencies.** This also sets up the Git hooks:

    ```bash
    yarn
    ```

4.  **Older clones only.** A clone that used Husky still points Git at the old hooks, which are
    gone, so no hook runs. Switch it once. All worktrees of the clone share the setting:

    ```bash
    git config --unset core.hooksPath
    yarn vp hooks enable
    ```

    `yarn vp hooks status` shows whether the hooks are on.

## Make a change

This repo uses **GitHub mode with a shared hot PR branch** (see `.agents/skills/work-loop/`):

1.  Check `yarn vibes-flow status`. If a feature branch is already checked out, join it and work
    there—multiple streams of work share one fat branch. If on `main`, open one with
    `yarn vibes-flow branch <type>/<slug> "<what>"`.
2.  Run the site with `yarn dev`. The packages rebuild as you edit them.
3.  Run `yarn check` and `yarn test`. `yarn fmt` fixes formatting and lint.
4.  Commit everything atomically by package with `yarn vibes-flow commit --plan` and
    `yarn vibes-flow commit --apply` (the `commit-everything` skill). The hooks block commits to
    `main`, format and lint staged files, type-check the repo, and validate conventional commit
    messages.
5.  Accumulate work on the hot branch until ready to land on `main`. Then run
    `yarn vibes-flow ceremony` (or `yarn vibes-flow ceremony --skip-version` to merge without
    cutting a release). Optional `.changeset/*.md` files override bumps or add release notes.

Vite+ runs all of this:

| Part        | Does                                        | Set up in                                            |
| ----------- | ------------------------------------------- | ---------------------------------------------------- |
| `vp pack`   | builds `dist/esm`, `dist/cjs`, `dist/types` | `pack.config.ts`, `packages/*/vite.config.ts`        |
| `vp run`    | runs builds in order, and caches them       | the `pack` task in `pack.config.ts`                  |
| `vp check`  | format, lint and types                      | `vite.config.ts`, `tsconfig.base.json`               |
| `vp test`   | Vitest                                      | `vite.config.ts`, `{apps,packages}/*/vite.config.ts` |
| `vp staged` | formats and lints staged files              | `vite.config.ts`                                     |
| `vp hooks`  | the Git hooks                               | `.vite-hooks/`                                       |

These tools do what Vite+ does not:

| Tool             | Does                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------- |
| Astro            | builds the site, with its own Vite 8 (`apps/hexagonoids/astro.config.js`)             |
| `astro-check`    | types in `.astro` files. It needs TypeScript 6, which `.yarnrc.yml` gives to it alone |
| `@heygrady/publish` | versions from conventional commits, commit-msg validation, packed-artifact verification (`yarn verify:packages`), changelogs and publishing |
| manypkg             | the same dependency versions in every workspace                                                                                           |

## Add a package

Copy `packages/template-ts`, then change the name in `package.json` and in its `vite.config.ts`.
Run `yarn` so that the workspace is known, and add a row to the package table in
[AGENTS.md](AGENTS.md).

## TypeScript options that surprise people

`tsconfig.base.json` is strict, and every package uses it. Two options cause most of the questions:

- **`exactOptionalPropertyTypes`:** `prop?: string` means the property may be missing, not that it may
  be `undefined`. If the value can be `undefined`, write `prop?: string | undefined`.
- **`noUncheckedIndexedAccess`:** `list[i]` may be `undefined`, even when you know that it is there.
  Check it first, or give a fallback: `list[i] ?? 0`.

## Release

Releases use `publish.ciMode: "pr-version"` in `vibes.json` so we can be patient about releasing
and land fat branches without cutting unnecessary versions:

- `yarn vibes-flow ceremony` gates the branch, runs `vibes-publish version` on the PR branch (writing
  package bumps and `CHANGELOG.md` entries without tags), opens/updates the PR, waits for CI, and
  merges it. Pass `--skip-version` to merge a PR without releasing.
- On merge to `main`, `.github/workflows/release.yml` runs `yarn vibes-publish ci` **only when a
  `CHANGELOG.md` changed** (or on `workflow_dispatch`). It tags each version on the merge commit,
  builds, verifies packed artifacts (`vibes-publish verify`), publishes in topological order to
  GitHub Packages, pushes `<folder>@<version>` tags, and creates GitHub Releases.
- Vercel deploys every merge to `main` automatically (`git-integrated`).

## Hosting

Vercel builds the site from `vercel.json`:

- `scripts/inject-npm-auth.sh` adds the registry token to `.yarnrc.yml` when `GITHUB_TOKEN` is set.
- `yarn vercel-build` builds the packages and then the site, without the task cache.
- `engines.node` in `package.json` picks the Node version. Keep it on the major version in
  `.node-version`.
- The rewrite sends every `/mode/*` path to the game.
- Both commands in `vercel.json` start the Yarn in `.yarn/releases` directly. Plain `yarn` fails
  there: Vercel keeps its own copy inside the repo folder, and the `"type": "module"` in our root
  `package.json` makes Node read that copy as an ES module.
- `npx vercel` deploys by hand. The Vercel command line tool is not a dependency.
