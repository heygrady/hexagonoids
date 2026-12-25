# The browser test, and what to try when CI has no WebGPU

`yarn test:browser` draws a still picture with the renderer, in Chromium, with WebGPU in software. In CI it
is the job `browser` in `.github/workflows/ci.yml`. The test is in `apps/hexagonoids/test/render/browser`.
The same command also trains on two pages of the site (`test/training/browser`).

It works on a Mac. **It has not run on Linux yet.** The flags differ between systems, so
`launchWithWebGpu.ts` tries four ways, and takes the first that puts a red canvas on a page:

1. the small headless Chromium;
2. the same, with Vulkan in software for the rest of the browser;
3. the full Chromium;
4. the full Chromium with Vulkan.

The log says which one worked. If none did, the error lists what each one said.

## Why these four

- [pmndrs/pathtracer](https://github.com/pmndrs/pathtracer/blob/main/scripts/examples-smoke.mjs) uses the
  flags of way 1 on `ubuntu-24.04`, and its runs pass. It does not show a canvas on the page, so it does not
  prove that part.
- [Babylon Lite](https://github.com/BabylonJS/Babylon-Lite/blob/master/scripts/bundle-scenes-core.ts) adds
  the Vulkan flags of way 2 on Linux.
- [Hilo3d](https://github.com/hiloteam/Hilo3d/blob/dev/playwright.config.ts) uses way 3 on `ubuntu-latest`,
  "for canvas presentation and screenshots".

## When one works

- Remove the ways that are not needed.
- If it is way 1 or 2, install less: `playwright-core install --with-deps --only-shell chromium`.

## When none works

Read what each way said, and try these in order:

1. **"There is an adapter, but the canvas shows …"**: drawing works and showing does not.
   [luma.gl](https://github.com/visgl/luma.gl/blob/master/scripts/playwright/get-playwright-launch-options.mjs)
   says that Linux needs a screen for this. Run `xvfb-run -a yarn test:browser` with `headless: false`.
2. **"no adapter"** or **"navigator.gpu is missing"**: add `--enable-gpu` and `--use-gpu-in-tests`. Then try
   Mesa's software driver: `sudo apt-get install -y mesa-vulkan-drivers`, with
   `--enable-unsafe-webgpu --enable-features=Vulkan --use-angle=vulkan` and without
   `--use-webgpu-adapter`.
3. **It starts, and then takes too long**: raise `testTimeout` in the test's `vite.config.ts`. It takes
   20 seconds on a Mac.
4. **Use a Mac in CI**: `runs-on: macos-latest`. It is the closest to where this works today, and it is free
   for a public repo. This is the way out that is most likely to work.
