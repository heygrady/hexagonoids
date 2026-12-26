// Ways to train. Each one is a frozen build of the packages in out/builds, so that a long run stays the same while the
// packages change. To try something, change the packages, pack them, and call `freeze.sh <name>`.
// `options` are for `createTraining`.
export const VARIANTS = {
  /** As in the game since 2026-12-26: points only, and a generation flies together. */
  game: { build: 'points' },
  /** All hits count in full only when half of the shots hit, and not three in ten. */
  strict: { build: 'strict' },
  /** Half of the flights start two seconds before another one of them hit a rock, in its place. */
  danger: { build: 'danger' },
  /** A network keeps the share of its score that is the share of rocks that it gets away from, in eight close calls. */
  calls: { build: 'calls' },
  /** The same with four close calls, and the square of the share: half the work, and a stronger term. */
  squared: { build: 'squared' },
  /** Two more inputs: the danger if the ship turns left and thrusts, and the same for right. */
  ways: { build: 'ways' },
  /** These inputs and the close calls. */
  both: { build: 'ways-squared' },
}

/** Where the packages of a build are. */
export const folderOf = (build) =>
  new URL(`../out/builds/${build}/node_modules/@heygrady`, import.meta.url).href

/** Call this before `pilots.mjs` is loaded. */
export const useBuild = (build) => {
  process.env.PACKAGES = folderOf(build)
}
