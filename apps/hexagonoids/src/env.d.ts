// `astro sync` writes this reference too, but a new checkout has not run it yet.
/// <reference types="astro/client" />

interface ImportMetaEnv {
  /**
   * Whether this page records what happens in the game, see `@heygrady/astro-telemetry`. Put everything that only records
   * behind an `if` on it, because a normal build must have none of that.
   */
  readonly TELEMETRY?: boolean
}
