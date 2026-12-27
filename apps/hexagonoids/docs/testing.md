# Testing the app

How the app's tests are set up, and the patterns that work for SolidJS hooks and for a game that draws. Run them
with `yarn workspace @heygrady/hexagonoids-app test`.

## Setup

`vite.config.ts` is only for the tests and the task runner. Astro does not read it. It gives the
tests:

- `@solidjs/vite-plugin`, with Solid's development build. If a test fails with `React is not defined` or
  `jsxDEV is not a function`, this plugin is not running. Fix the config; do not stub `React`.
- The `jsdom` environment, so `window` and the DOM exist.
- `test/helpers/setupTests.ts`, which loads the DOM matchers.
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

`test/helpers/renderGame.tsx` puts the whole game on a page, without a graphics card. A stand-in
(`fakeRenderer.ts`) takes the place of the renderer, and keeps the lists that it would draw. A test can press
keys, play frames, end a game, scroll it out of view and change its size. See `test/menu/GameMenu.test.tsx`, which
covers the menus, pause, the keyboard, observe mode, spawn debug and a browser without audio. The rules behind them
are plain functions with tests of their own, next to it. Training needs web workers, so the test reports its progress by hand.

Send keys to the element that has the focus, the way a browser does. Solid shows a change a moment later,
so put each event in `act`, which waits for it. `frames` does that by itself.

```ts
const { state, lists, frames } = await renderGame(() => mocks.engine)
act(() => fireEvent.keyDown(document.activeElement ?? document.body, { key: ' ' }))
frames(3)
expect(state.bullets.size).toBe(0)
expect(lists.bullets.count).toBe(0)
```

Every run plays the same game: the engine gets a seed, and so do the shapes of the rocks and sparks. A test
must still not count on luck, because a change to the rocks or the pilots makes the same seed another game:

- Use `safeFrames` when nothing must hit the player. Opponents do not see the player then, so they behave
  differently.
- Put things on the other side of the globe when they must be out of sight.

## The canvas

`test/canvas/GameCanvas.test.tsx` covers what decides when a picture is drawn: a browser without WebGPU, a graphics card
that goes away, a pause, another size, and a page that scrolls. It uses the same stand-in.

## Each picture

`test/frame/` tests how each picture is worked out, without a page or a graphics card. `frame.test.ts` plays games
with `createGame` and looks at the lists that come out.

To see that a change leaves the pictures as they were, play the same game in two builds of the site and
[compare every pixel](babylon-lite.md#compare-the-pictures).

## Sound

`test/sound/sounds.test.tsx` plays the real sounds into memory and measures them: how loud, how long, and
which pitch. `test/sound/GameSound.test.tsx` checks which sound the game asks for, and when.
`test/music/MusicRoom.test.tsx` renders the sounds with and without the music path. It fails if one sample of a sound is
different.

## The game loop

`test/engine/useGameLoop.test.ts` replaces only `onTick` and `useEngine`. The stand-in for `onTick` keeps the
function that it gets, and the test calls that function to play one frame. `FrameProvider.test.tsx` checks the
order: everything moves before the sound looks.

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
  `afterEach(() => vi.unstubAllGlobals())`. See `test/helpers/layout.ts`.
- **Do not mock `solid-js`.** Render the component, or use `createRoot`.

## In a real browser

`yarn test:browser` builds everything and then runs the `*.browser.ts` files in Playwright's Chromium:

- `test/render/browser/renderer.browser.ts`: the renderer alone, and what happens when the graphics card goes away.
- `test/render/browser/game.browser.ts`: the built front page. It plays, pauses, changes its size and scrolls, and shows a
  message without WebGPU.
- `test/training/browser/`: the training on both pages.

It takes about three minutes, so it is not part of `yarn test`. CI runs it in jobs of its own. The first time, install
the browser: `yarn workspace @heygrady/hexagonoids-app playwright-core install --only-shell chromium`.

Chromium draws in software there, so it needs no graphics card. `test/render/browser/launchWithWebGpu.ts` has the flags.
They work on a Mac, and on the Linux machines of CI. It first puts one red picture on a page. If that fails, the error
says why:

- **"there is an adapter, but the canvas shows …"**: drawing works, and showing does not. Try the full Chromium
  (`channel: 'chromium'`), or a screen: `xvfb-run -a yarn test:browser` with `headless: false`.
- **"no adapter"** or **"navigator.gpu is missing"**: a new Chromium may have renamed a flag. Look at how
  [Babylon Lite](https://github.com/BabylonJS/Babylon-Lite/blob/master/scripts/bundle-scenes-core.ts) starts it.
