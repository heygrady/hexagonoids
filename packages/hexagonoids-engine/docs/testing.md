# Testing the engine

The engine needs no browser. Tests build a game, call a function or `step()`, and look at the state.
Run them with `yarn workspace @heygrady/hexagonoids-engine test`.

## Physics: two files for each function

In `test/engine/physics/`:

- **`<name>.test.ts`** checks behaviour: the ship turns the right way, a speed stays under its limit.
- **`<name>.quantitative.test.ts`** checks exact numbers for known inputs.

Put new number tables in the quantitative file, so the behaviour stays easy to read.
`move.fastParity.test.ts` checks that the fast movement math gives the same answers as the full
quaternion math.

## File size

Split a test file when its subjects are separate. Keep it whole when every test uses the same setup
and the same function, even if it is long. `step.test.ts` is one of those.

## Hooks

`EngineHooks` (`src/features/engine/hooks.ts`) lets the caller react to what happens in a tick. Three
of the hooks are declared but **nothing calls them**:

| Called                                              | Never called        |
| --------------------------------------------------- | ------------------- |
| `onCollision`, `onScoreChanged`                     | `onEntitySpawned`   |
| `onPlayerDied`, `onPlayerRegenerated`, `onGameOver` | `onEntityDestroyed` |
| `getRegenerationPosition`, `verifyCollision`        | `onWaveSpawned`     |
| `isRockOnScreen`                                    |                     |

To test a new wave, read `state.wave` after the step. To test a new or destroyed rock or bullet,
compare `state.rocks.size` or `state.bullets.size` before and after.

When a test passes in a mock hook, check that hook. If the test does not care about it, leave it out.

## The Solid layer

Tests in `test/solid/` create the engine and its hooks with `inRoot()`, which disposes them after the
test. Change the game outside it: Solid does not allow a write where things are created.

The tests run Solid's development build, and `test/helpers/noDiagnostics.ts` fails a test when Solid
reports a mistake in it.
