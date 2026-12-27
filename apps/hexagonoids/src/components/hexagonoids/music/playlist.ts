import { assembleSongWithMotifs, type SongSheet } from '@heygrady/tone-song'
import { library, sheets } from '@heygrady/tone-song/outrun'

import type { TrackChoice } from './moods'

const DEFAULT_TEMPO = 102
const DEFAULT_PLAYLIST_COUNT = 3

/**
 * Generates a steady-tempo playlist of self-contained 64-bar songs with bespoke
 * Motif A/B, arp echo, and bass anchor patterns attached to each sheet.
 *
 * Every song in the playlist shares the reference sheet's exact `baseTempo` so
 * there is never a mid-planet tempo wobble, while different `visitSeed` values
 * yield a fresh soundtrack on every visit.
 */
export function buildPlacePlaylist(
  track: TrackChoice,
  visitSeed: number,
  count = DEFAULT_PLAYLIST_COUNT
): readonly SongSheet[] {
  const baseTempo =
    sheets.find((sheet) => sheet.name === track.sheet)?.tempo ?? DEFAULT_TEMPO

  return Array.from({ length: count }, (_, i) => {
    const { sheet } = assembleSongWithMotifs(
      library,
      {
        style: track.style,
        tempo: baseTempo,
        name: `${track.sheet}-gen-${i + 1}`,
      },
      `${visitSeed}-${track.sheet}-${track.style}-${i}`
    )
    // Lock tempo to `baseTempo` verbatim (style presets may apply a tempo scale inside assembleSong).
    return sheet.tempo === baseTempo ? sheet : { ...sheet, tempo: baseTempo }
  })
}
