---
name: monorepo-tips
description: Cross-cutting gotchas and conventions for the hexagonoids monorepo — TypeScript strict options, exactOptionalPropertyTypes, and documentation structure.
tags: [work-session, typescript, monorepo]
---

# Monorepo Tips

## TypeScript options

Every library package extends `tsconfig.base.json` at the root of the repo. It holds the strict
options, so a package does not repeat them. `noPropertyAccessFromIndexSignature` is not one of them:
write `obj.key`, not `obj['key']`, for a `Record<string, unknown>`.

## TypeScript: exactOptionalPropertyTypes

`exactOptionalPropertyTypes` is on in `tsconfig.base.json`. This has a
non-obvious consequence when constructing objects where optional fields might
be `undefined` at runtime:

```typescript
// WRONG — TS error when value might be undefined at runtime:
interface Foo { bar?: string }
const x: Foo = { bar: maybeUndefined }  // error if maybeUndefined: string | undefined

// CORRECT — declare as T | undefined explicitly:
interface Foo { bar?: string | undefined }
const x: Foo = { bar: maybeUndefined }  // ok
```

This applies to `AgentContext.executor`, simulation config optional fields, and
any interface where the runtime value may literally be `undefined`. Type the
property as `prop?: T | undefined` (not just `prop?: T`) to satisfy exact
optional assignment constraints.

## TypeScript: noUncheckedIndexedAccess

Also on in `tsconfig.base.json`. Array indexing returns `T | undefined` even
when you've verified the index is in-bounds (e.g., with `Math.min` clamping).
Use `?? fallback` to satisfy TypeScript:

```typescript
const count = ROCK_WAVE_SIZES[waveIndex] ?? 0
```

## Documentation Structure

There is **no `docs/` directory** in this monorepo. Documentation infrastructure
referenced by primers (package charters, ADR index, integration playbooks,
context maps) does not exist. All package-level documentation lives exclusively
in per-package `CLAUDE.md` files. The repo as a whole is described in the root
`AGENTS.md` and `development.md`.

Do not create stub docs/ directories or placeholder files — update the relevant
`CLAUDE.md` instead.

## Documentation Triage Rule

When deciding which packages need doc updates after a session:
- **Skip** packages with only `package.json` changes (e.g., dependency bumps,
  script fixes) or test-only changes.
- **Update** only packages with semantic API changes (exported symbol added,
  renamed, or removed) or behavioral changes visible to consumers.

## Yarn Workspace Graph Refresh

When a newly added workspace is not recognized by `yarn workspace ...` commands,
run `yarn install` at the repo root to refresh the workspace graph. This is
required after adding a workspace package before Yarn will resolve it.

## Yarn v4 Node Shim

To run Node through Yarn v4, use `yarn node`. The `-s` flag is not supported for
this invocation (`yarn -s node` fails).

`yarn node --input-type=module -e` throws `ERR_INPUT_TYPE_NOT_ALLOWED`; drop the
`--input-type` flag and use `yarn node -e` for inline scripts instead.

## New Package Checklist

When creating a new package by copying `template-ts`:

1. `cp -r packages/template-ts packages/new-package`
2. Update `package.json`: name, version, dependencies
3. Change the package folder in `vite.config.ts` (`packTasks('packages/new-package')`)
4. Clear template placeholder files from `src/` and `test/`
5. Add a row to the package table in `AGENTS.md`
6. Add runtime dependencies via `yarn workspace @heygrady/new-package add ...`
