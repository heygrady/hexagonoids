# Babylon Lite

[Babylon Lite](https://doc.babylonjs.com/lite/) (`@babylonjs/lite`) draws the game, with WebGPU only. One file uses it,
`src/components/hexagonoids/render/renderer.ts`. The API is in `node_modules/@babylonjs/lite/index.d.ts`.

The version in `package.json` is exact, without a `^`. Lite is young, and also changes its API in minor and patch
releases. So upgrade it on purpose, and look at the pictures.

## Upgrade it

1. Choose a version that is at least 7 days old. Read the changelog in the package, from the old version to the new
   one.
2. Keep a build of the site from before: `yarn build`, and copy `apps/hexagonoids/dist` to another folder.
3. Change the version in `apps/hexagonoids/package.json`, then run `yarn`, `yarn check` and `yarn build`.
4. Compare the pictures of the two builds, as below. If pixels differ, look at them and find out why.
5. Run `yarn test:browser render/browser`.
6. Measure both builds. The page should not get larger or slower.
7. Look at the workarounds below. Remove those that the new version makes unnecessary.

## Compare the pictures

```sh
node apps/hexagonoids/scripts/compare.mjs <old build> <new build> <folder for pictures> 20 300 700 1100
```

It plays the same game in both builds, with the same keys, clock and random numbers, and compares every pixel at the
frames that you name. The same build twice differs in no pixel. `GAME=arena` plays against 10 opponents, and
`GAME=observe` runs observe mode. In observe mode the pictures also change when the training or neat-js does.

Use it for any change that must leave the picture as it was, not only for Lite.

## Measure

```sh
node apps/hexagonoids/scripts/measure.mjs 7 <old build> <new build>
```

It prints what the page downloads, when the first picture is there, and what each frame costs: processor time, memory
and draw calls. `GAME` works as above. `LOAD_ONLY=1` leaves out the frames, and `PLAY_ONLY=1` the download.

Both scripts start the Chromium of Playwright, with the graphics card of a Mac. `launch` in `scripts/browser.mjs` has the
flag that another system needs to change.

## Workarounds

All in `renderer.ts`, for version 1.48.0:

- **A lost graphics card.** `enableDeviceLostSceneRecovery` crashes the page, because it goes on using matrices of the old
  device. The renderer makes the whole scene again. A browser test crashes the graphics process to check it.
- **No WebGPU.** Lite's own error is only a number. The renderer asks the browser what is missing.
- **`onBeforeRender` once only.** Lite calls these back in the reverse of the order in which they were added.
