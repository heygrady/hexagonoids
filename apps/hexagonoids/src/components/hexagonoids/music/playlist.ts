import { assembleSong, type SongSheet } from '@heygrady/tone-song'
import { library, sheets } from '@heygrady/tone-song/outrun'

import type { TrackChoice } from './moods'

const DEFAULT_TEMPO = 102
const DEFAULT_PLAYLIST_COUNT = 3

/**
 * Generates a steady-tempo playlist of distinct 64-bar songs for a menu, map,
 * or planet.
 *
 * Every song in the playlist shares the reference sheet's exact `baseTempo` so
 * there is never a mid-planet tempo wobble, while each song gets its own key,
 * chord progressions, 8-bar A/B lead hooks, and groove pairings. Different
 * `visitSeed` values yield a completely fresh soundtrack on every visit.
 */
export function buildPlacePlaylist(
  track: TrackChoice,
  visitSeed: number,
  count = DEFAULT_PLAYLIST_COUNT
): readonly SongSheet[] {
  const baseTempo =
    sheets.find((sheet) => sheet.name === track.sheet)?.tempo ?? DEFAULT_TEMPO
  return Array.from({ length: count }, (_, i) => {
    const song = assembleSong(
      library,
      {
        style: track.style,
        tempo: baseTempo,
        name: `${track.sheet}-gen-${i + 1}`,
      },
      `${visitSeed}-${track.sheet}-${track.style}-${i}`
    )
    // Lock tempo to `baseTempo` verbatim (style presets may apply a tempo scale inside assembleSong).
    return song.tempo === baseTempo ? song : { ...song, tempo: baseTempo }
  })
}
