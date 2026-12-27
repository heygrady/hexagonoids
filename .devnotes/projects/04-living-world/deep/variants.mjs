// Ways to train. Each one is a frozen build of the packages in out/builds, so that a long run stays the same while the
// packages change. To try something, change the packages, pack them, and call `freeze.sh <name>`.
// `options` are for `createTraining`.
export const VARIANTS = {
  /** As in the game since 2026-12-26: points only, and a generation flies together. */
  game: { build: 'points' },
  /** All hits count in full only when half of the shots hit, and not three in ten. */
  strict: { build: 'strict' },
  /** A network keeps the square of the share of rocks that it gets away from, in four close calls. */
  squared: { build: 'squared' },
  /** Two more inputs: the danger if the ship turns left and thrusts, and the same for right. */
  ways: { build: 'ways' },
  /** These inputs and the close calls. */
  both: { build: 'ways-squared' },
  /** As in the game since the close calls: `squared`, but none for the miner, and an engine that is faster. */
  lessons: { build: 'lessons' },
  /** Settings for the long run, for populations that stand still: see `fork.mjs`. The first one changes nothing. */
  on: { build: 'lessons', options: {} },
  prune: {
    build: 'lessons',
    options: {
      config: {
        neat: { removeLinkProbability: 0.2, removeNodeProbability: 0.03 },
      },
    },
  },
  kinds: { build: 'lessons', options: { population: { speciesTarget: 8 } } },
  /** The plain way against luck, with as many flights in all: fewer networks that fly more, and the best eight fly again. */
  few: {
    build: 'lessons',
    options: {
      games: 20,
      populationSize: 40,
      population: { populationSize: 40, elites: 8 },
    },
  },
  /** Ten times the flights for each network. What if flights were cheap? Compare it for the same generations, and not for the same time. */
  many: { build: 'lessons', options: { games: 80 } },
  /** More flights for each network, in worlds of four flights with close calls of their own. */
  f24: { build: 'flights', options: { games: 24 } },
  f40: { build: 'flights', options: { games: 40 } },
  f80: { build: 'flights', options: { games: 80 } },
  /** 40 flights on average: 16 for all, 40 for the better half, and 100 for the best fifth. */
  stages: {
    build: 'flights',
    options: {
      stages: [
        { rounds: 4, share: 1 },
        { rounds: 6, share: 0.5 },
        { rounds: 15, share: 0.2 },
      ],
    },
  },
  /**
   * All flights in a world count as one long flight, and its score is the root of its points a minute, less for a bad aim and for
   * standing still, times the share of close calls. `measure.mjs` says that it has less luck. Nobody learned with it yet.
   */
  root: { build: 'root', options: {} },
  root24: { build: 'root', options: { games: 24 } },
  /** An old population with young visitors, see `visit.mjs`. */
  visit: { build: 'lessons', options: {} },
  /** Close calls for a population that learned without them for 1,000 generations. */
  late: { build: 'lessons', options: {} },
  /** Colonies: as in the game, on a small world and on the largest one. */
  pale: { build: 'worlds', options: { world: 'pale' } },
  magnus: { build: 'worlds', options: { world: 'magnus' } },
}

/** Where the packages of a build are. */
export const folderOf = (build) =>
  new URL(`../out/builds/${build}/node_modules/@heygrady`, import.meta.url).href

/** Call this before `pilots.mjs` is loaded. */
export const useBuild = (build) => {
  process.env.PACKAGES = folderOf(build)
}
