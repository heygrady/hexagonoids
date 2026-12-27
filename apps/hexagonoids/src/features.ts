/**
 * Flags for work that waits for approval before joining the main game at `/`.
 */
export interface FeatureFlags {
  /** Enable the live generative soundtrack and mood-driven mix. */
  music?: boolean
}

/**
 * Work in progress previewed at `/feature/<name>/` while `/` keeps only what
 * has been approved. When a feature is approved, its flags move into
 * `APPROVED` and its entry here is removed.
 */
export interface Feature {
  /** Path segment under `/feature/<name>/`. */
  name: string
  /** Human-readable title shown on the feature index and page. */
  title: string
  state: 'building' | 'ready'
  /** What to listen or look for while previewing this feature. */
  lookFor: readonly string[]
  /** Flags enabled on top of `APPROVED` when previewing this feature. */
  flags: FeatureFlags
}

/** Flags approved for the main game at `/`. Every preview starts from these. */
export const APPROVED: FeatureFlags = {}

export const FEATURES: readonly Feature[] = [
  {
    name: 'music',
    title: 'Live soundtrack and dynamic moods',
    state: 'building',
    lookFor: [
      'Music starts on the first key or click and plays continuously across menus and games',
      'Energy, brightness, and space follow the active screen and world without sudden jumps',
      'Pausing softens the mix and the music switch turns it off cleanly',
      'Sound effects stay bit-for-bit identical to the main game',
    ],
    flags: { music: true },
  },
]

export function featureNamed(name: string | undefined): Feature | undefined {
  return FEATURES.find((feature) => feature.name === name)
}

export function resolveFeatureFlags(name: string | undefined): FeatureFlags {
  const feature = featureNamed(name)
  if (feature === undefined) return { ...APPROVED }
  return { ...APPROVED, ...feature.flags }
}
