// Ways to train. Each one is a frozen build of the packages in out/builds, so that a long run stays the same while the
// packages change. To try something, change the packages, pack them, and call `freeze.sh <name>`.
// `options` are for `createTraining`.
export const VARIANTS = {
  /** As in the game since 2026-12-26: points only, and a generation flies together. */
  game: { build: 'points' },
  /** All hits count in full only when half of the shots hit, and not three in ten. */
  strict: { build: 'strict' },
}

/** Call this before `pilots.mjs` is loaded. */
export const useBuild = (build) => {
  const folder = `../out/builds/${build}/node_modules/@heygrady`
  process.env.PACKAGES = new URL(folder, import.meta.url).href
}
