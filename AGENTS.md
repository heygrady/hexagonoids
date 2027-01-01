# hexagonoids

Asteroids on a sphere, played in the browser, and the NEAT training that evolves agents to fly the
ship. Tic-tac-toe is a second, smaller training demo. A Yarn 4 monorepo with Vite+ (`vp`): one app
in `apps/`, the libraries in `packages/<name>`, each called `@heygrady/<name>`. The site is
<https://hexagonoids.heygrady.com>. [development.md](development.md) has setup, releases and
hosting.

## How work moves

- **Notes.** [.devnotes/board.md](.devnotes/board.md) lists all open work, one ticket for each piece.
  Each ticket is on one track, an area of work (`game`, `agents` or `repo`), and the track's file says
  what is happening now. [.devnotes/README.md](.devnotes/README.md) has the formats.
- **Before you start,** read the board, the ticket and its track. File a ticket if there is none.
- **As you work,** add a line to the ticket's log and to the day's log,
  `.devnotes/log/<YYYY-MM-DD>.md`.
- **When you finish,** move the ticket to `.devnotes/tickets/closed/`, or to `parked/` if it is put
  off, and update the board and the track in the same commit.
- **How the code works** is not a ticket. It goes in the package's own `docs/`.
- Files for an agent to look at go in `.operator/`, and scratch work in `.local/`. Git ignores both.
- **GitHub mode, shared hot PR branch:** `main` only by merged PR (`work-loop`
  `references/github-mode.md`). Everyone works on the one shared feature branch checked out in the
  main tree—multiple streams of work ride together on this fat hot branch. Never switch, stash,
  reset, or open worktrees for routine work. Check `yarn vibes-flow status` first; open a branch
  from `main` with `yarn vibes-flow branch <type>/<slug> "<what>"`.
- **Commit everything:** use the `commit-everything` skill (`yarn vibes-flow commit --plan` /
  `--apply`) to commit the whole tree in atomic conventional commits by package. Commits are
  conventional: `<type>(<scope>): <subject>`, where scope is a workspace name without `@heygrady/`
  (such as `hexagonoids-engine` or `hexagonoids-app`), `devnotes`, or `repo` for repo-level files.
  Use `yarn vibes-flow working <package> --for 2h "<ticket>: <why>"` only when holding a package
  uncommitted on purpose.
- **Fat branch & patient releasing:** accumulate changes across tickets and packages on the shared
  hot branch instead of opening small per-task PRs or cutting frequent releases. When ready to land
  on `main`, run `yarn vibes-flow ceremony` (`vibes.json` `publish.ciMode: "pr-version"`): it
  versions changed packages on the PR branch (or pass `--skip-version` to merge without releasing),
  lands the PR on green CI, and lets `.github/workflows/release.yml` (`vibes-publish ci`, triggered
  only on `**/CHANGELOG.md` changes) tag and publish on merge. Hand-written `.changeset/*.md` files
  are optional overrides for `1.0.0` promotions or custom release notes.
- Merging to `main` deploys the site on Vercel (`apps/hexagonoids`, `git-integrated`).

## Toolchain

- Node is pinned in `.node-version`, Yarn in `packageManager`, Vite+ in the `catalog` of
  `.yarnrc.yml`. New dependency versions wait a week before they install, except
  `@neat-evolution/*`.
- Vite+ is the one tool: oxfmt, oxlint, TypeScript 7, Vitest, tsdown (`vp pack`), the task runner
  and the Git hooks. The root `vite.config.ts` holds the format, lint and staged-file rules.
- Astro 7 builds the app with its own Vite 8. `astro-check` covers the types in `.astro` files.
- `@heygrady/flow` runs the hot-branch workflow (`status`, `branch`, `commit`, `working`,
  `ceremony`, `land`); `@heygrady/publish` handles versioning, changelogs, packed-artifact
  verification, commit-message linting, and publishing; `@heygrady/repo-doctor` checks repo policy
  and cross-repo links; `manypkg` checks the workspaces. Core skills from
  `@heygrady/vibes-repo-skills` are linked in `.agents/skills/`.

## Commands

Run from the repo root. Do not `cd` into a package: the working folder carries over to later calls.

| Command                    | What it does                                                       |
| -------------------------- | ------------------------------------------------------------------ |
| `yarn`                     | install, and set up the Git hooks                                  |
| `yarn dev`                 | the site, with the packages rebuilding as you edit                 |
| `yarn build`               | build the packages that changed, then the site                     |
| `yarn build:packages`      | the same without the site                                          |
| `yarn fmt` (`yarn format`) | fix formatting and lint; `yarn fmt:check` only checks the format   |
| `yarn lint`                | the linter alone                                                   |
| `yarn check`               | the gate: format, lint, types, `.astro` files, workspaces          |
| `yarn test`                | every test; `yarn coverage` adds coverage                          |
| `yarn test:browser`        | build, then the renderer and the training pages in Chromium        |
| `yarn demo`                | the hexagonoids training runner; add `train`, `baseline`, `replay` |
| `yarn vibes-flow status`   | hot-branch status, dirty files by package, PR state, next step     |
| `yarn vibes-flow commit`   | `--plan` / `--apply` for atomic conventional commits by package    |
| `yarn vibes-flow ceremony` | gate, version on PR (`--skip-version` to hold release), and land   |

`check`, `lint` and `test` build the packages first, because packages import each other's `dist/`.
While editing, run the test you are working on:

```sh
yarn test packages/tictactoe-game/test/boardToKey.test.ts -t "name"   # one file, one test
yarn test packages/hexagonoids-engine                                 # one package
yarn test --changed                                                   # what your edits reach
```

One package, with the dependencies it needs (`build`, `check`, `format`, `lint`, `test`, and
`bench` where there are benchmarks):

```sh
yarn workspace @heygrady/hexagonoids-engine test
yarn workspace @heygrady/hexagonoids-engine add some-lib
```

For a set of packages, call the task runner. Its build task is named `pack`:

```sh
yarn vp run --filter '@heygrady/hexagonoids-demo...' pack     # demo and what it depends on
yarn vp run --filter '...@heygrady/hexagonoids-engine' pack   # engine and what depends on it
yarn vp run --last-details                                    # why each task was cached or not
```

What happened in the play sessions on this computer, and a finished build that records them
([how](packages/hexagonoids-telemetry/README.md)):

```sh
yarn telemetry        # the list; `yarn telemetry 1` describes the newest one
LOCAL_TELEMETRY=1 yarn build && yarn playtest apps/hexagonoids/dist 4331
```

Builds are cached and tests never are. The build's inputs are listed in `pack.config.ts`; a build
that starts to read another file must list it there.

## Packages

One package owns each domain. A package may import only the workspaces in its row, and what those
bring with them. Add a row with every new package.

| Package                      | Owns                                                   | May depend on                                              |
| ---------------------------- | ------------------------------------------------------ | ---------------------------------------------------------- |
| `hexagonoids-engine`         | The game without a display: state, physics, collisions | —                                                          |
| `hexagonoids-environment`    | What an agent sees and does in the game, and its score | hexagonoids-engine                                         |
| `hexagonoids-demo`           | Training and replay, in Node and in browser workers    | hexagonoids-environment                                    |
| `tournament-strategy`        | A tournament that scores agents by matches             | —                                                          |
| `tictactoe-game`             | Tic-tac-toe rules and simple players                   | —                                                          |
| `tictactoe-environment`      | Tic-tac-toe matches, and an exact exam of a player     | tictactoe-game                                             |
| `tictactoe-demo`             | Tic-tac-toe training and play in the terminal          | tictactoe-environment, tictactoe-game, tournament-strategy |
| `telemetry`                  | Recording events, and keeping them in files            | —                                                          |
| `astro-telemetry`            | The same for the pages of an Astro site                | telemetry                                                  |
| `hexagonoids-telemetry`      | What the game records, and which question it answers   | telemetry                                                  |
| `template-ts`                | The starting point for a new package                   | —                                                          |
| `apps/hexagonoids` (private) | The site: rendering, input, game modes, both demos     | every package except template-ts and tournament-strategy   |

`@neat-evolution/*` is the NEAT library, from `neat-evolution/neat-js`, installed from GitHub
Packages. Any package that trains or runs a network may use it.

## Rules

- **No `!`** (non-null assertion) and **no `any`** in new code. Narrow with a check and an early
  return, `continue` or throw. The linter warns about the old ones; do not add new warnings.
- **Imports:** relative imports end in `.js`. Tests import from `vite-plus/test`.
- **Exports point at `dist/`**: ES modules in `dist/esm`, CommonJS in `dist/cjs`, types in
  `dist/types`.
- **Small worker files for each page that trains:** `train.worker.ts`, which calls `serveWorker`, and in the game
  `population.worker.ts`, which calls `servePopulations`. No page code in them, nothing that needs Node, and no Vite
  settings for them
  ([how it works](apps/hexagonoids/docs/structure.md#training-in-the-browser)).
- **Runs repeat from a seed.** Take the RNG as an argument; do not call `Math.random()` in the
  engine, the environments or `hexagonoids-demo`.

## Solid 2

The site uses Solid 2, which is not Solid 1 and not React. Its guides come with the installed version, so
read them there and do not work from memory:

- **Before you edit Solid code,** read `node_modules/solid-js/skills/solid-2.0/SKILL.md`. Look names up
  in `node_modules/solid-js/CHEATSHEET.md`.
- **When a code appears,** such as `[REACTIVE_WRITE_IN_OWNED_SCOPE]`, read its section in
  `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md` and fix the cause. Do not hide it with
  `untrack`, `ownedWrite` or `runWithOwner(null, …)`. A code fails the test that caused it, and the
  linter catches many of the same mistakes.
- **To see what ran again and why,** read
  `node_modules/@solidjs/diagnostics/skills/agent-loops/SKILL.md`.

Three rules catch most mistakes:

1. Read props where you use them (`props.name`). Do not destructure them, and pass values, not
   accessors.
2. `createEffect` takes two functions: the first reads, the second acts. Never write in the first one, a
   memo or a component's body. The game is not in Solid at all: it is a plain object that changes in place. Read
   it in a frame callback, and give the page a signal if it has to follow something.
3. Change a store through its draft: `setStore((s) => { s.user.name = 'B' })`.

## Read before you change

- The app: [structure](apps/hexagonoids/docs/structure.md), [testing](apps/hexagonoids/docs/testing.md),
  [Babylon Lite](apps/hexagonoids/docs/babylon-lite.md): upgrades, comparing pictures, measuring
- The engine: [collisions](packages/hexagonoids-engine/docs/collisions.md),
  [how rocks fill the world](packages/hexagonoids-engine/docs/rocks.md),
  [seeding](packages/hexagonoids-engine/docs/seeding.md),
  [testing](packages/hexagonoids-engine/docs/testing.md)
- What agents see and do: [encoding](packages/hexagonoids-environment/docs/encoding.md), and what they are
  rewarded for: [goals](packages/hexagonoids-environment/docs/goals.md)
- Training: [the commands](packages/hexagonoids-demo/README.md),
  [profiling](packages/hexagonoids-demo/docs/profiling.md)
