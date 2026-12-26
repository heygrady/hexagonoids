# Testing the app

How the app's tests are set up, and the patterns that work for SolidJS hooks and Babylon.js
objects. Run them with `yarn workspace @heygrady/hexagonoids-app test`.

## Setup

`vite.config.ts` is only for the tests and the task runner. Astro does not read it. It gives the
tests:

- `@solidjs/vite-plugin`, with Solid's development build. If a test fails with `React is not defined` or
  `jsxDEV is not a function`, this plugin is not running. Fix the config; do not stub `React`.
- The `jsdom` environment, so `window` and the DOM exist.
- `test/helpers/setupTests.ts`, which loads the DOM matchers.
- `test/helpers/equalsWithEpsilon.ts`, which compares numbers and vectors with a small tolerance.
- `test/helpers/noDiagnostics.ts`, which fails a test when Solid reports a mistake in it, even one that
  the code catches. The message has a code. Look it up in
  `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md` and fix the cause. For a test that
  causes one on purpose, wrap that part in `captureArtifact` and check it with `expectDiagnostic`.

## What to test

Test what the player or the engine can see: the inputs that reach `engine.tick()`, the clamped
frame time, the text on screen. Do not test that a listener was registered. That kind of test
breaks when code moves and catches nothing.

A new branch in a `<Switch>`, a renamed import or plain markup needs no test.

## The whole game

`test/helpers/renderGame.tsx` puts the whole game on a page, without a graphics card. A test can press
keys, play frames and end a game. See `test/menu/GameMenu.test.tsx`, which covers the menus, pause, the
keyboard, observe mode, spawn debug and a browser without audio. The rules behind them are plain functions
with tests of their own, next to it. Training needs web workers, so the test reports its progress by hand.

Send keys to the element that has the focus, the way a browser does. Solid shows a change a moment later,
so put each event in `act`, which waits for it. `frames` does that by itself.

```ts
const { state, frames } = await renderGame(() => mocks.engine)
act(() => fireEvent.keyDown(document.activeElement ?? document.body, { key: ' ' }))
frames(3)
expect(state.bullets.size).toBe(0)
```

Every run plays the same game: the engine gets a seed, and so do the shapes of the rocks and sparks. A test
must still not count on luck, because a change to the rocks or the pilots makes the same seed another game:

- Use `safeFrames` when nothing must hit the player. Opponents do not see the player then, so they behave
  differently.
- Put things on the other side of the globe when they must be out of sight.

## The next picture

`test/frame/` tests how each picture is worked out, without a page or a graphics card. `frame.test.ts` plays games
with `createGame` and looks at the lists that come out. Until the game draws with Babylon Lite, two tests compare
the new code with the code that it will replace:

- `test/frame/sameCrashesAsToday.test.ts` asks both crash checks about 30,000 places.
- `test/experiments/babylonLite.test.tsx` runs the new frame inside today's game, through Play, an arena and observe
  mode. Each picture has to have the same things in the same places, the same cells, light and camera.

If the second one fails after a change to the look of the game, make the same change in `frame/`.

## Sound

`test/sound/sounds.test.tsx` plays the real sounds into memory and measures them: how loud, how long, and
which pitch. `test/sound/GameSound.test.tsx` checks which sound the game asks for, and when.

## The game loop

`test/engine/useGameLoop.test.ts` runs the hook inside Solid's `createRoot`, so its cleanup runs
too. It replaces only `useScene` and `useGameState`. The fake scene keeps the function that the hook
adds to `onBeforeRenderObservable`, and the test calls that function to play one frame.

## Modes

Test modes through `AppModeProvider`, not by calling a mode's component. See
`test/modes/AppModeProvider.test.tsx`.

## Mocks and globals

- **`vi.mock` runs before the rest of the file.** A mock function that a `vi.mock` factory uses
  straight away must come from `vi.hoisted`, or the test fails with
  `Cannot access '<name>' before initialization`.

  ```ts
  const { doThing } = vi.hoisted(() => ({ doThing: vi.fn() }))
  vi.mock('../myModule.js', () => ({ doThing }))
  ```

- **Stub a global inside the test that needs it**, with `vi.stubGlobal`, and undo it with
  `afterEach(() => vi.unstubAllGlobals())`. See `test/utils/screenDimensions.test.ts`.
- **Do not mock `solid-js`.** Render the component, or use `createRoot`.

## In a real browser

`yarn test:browser` builds everything and then runs the `*.browser.ts` files in Playwright's Chromium: the
renderer in `test/render/browser/`, and the training on both pages in `test/training/browser/`. It takes
about two minutes, so it is not part of `yarn test`. CI runs it in a job of its own. The first time, install
the browser: `yarn workspace @heygrady/hexagonoids-app playwright-core install chromium`.

## Babylon.js objects

Babylon has a `NullEngine` that needs no graphics card. Make one with a real `Scene`, and dispose
both when the tests end. See `test/engine/*NodePool.test.ts`.

- Import `@babylonjs/core/Meshes/instancedMesh` before you call `createInstance()`. Babylon adds
  that feature as a side effect of the import.
- Use `CreateBox` as the stand-in for a ship, rock or bullet mesh. It is enough to test the pool.
- `pool.release(nodes)` runs the pool's reset even for nodes the pool did not hand out. So a test
  can build its own nodes, release them, and check that they are hidden.
- `initializeBulletMaster` keeps its mesh in a module variable, which lasts for the whole test file.
  Creating it and calling it twice are therefore one test, which counts `scene.meshes`.
