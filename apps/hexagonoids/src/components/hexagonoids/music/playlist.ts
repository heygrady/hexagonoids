import {
  assembleSongWithMotifs,
  type Library,
  type SongSheet,
} from '@heygrady/tone-song'
import { library as baseLibrary, sheets } from '@heygrady/tone-song/outrun'

import type { TrackChoice } from './moods'

const DEFAULT_TEMPO = 102
const DEFAULT_PLAYLIST_COUNT = 3

export interface PlacePlaylist {
  readonly sheets: readonly SongSheet[]
  readonly library: Library
}

/**
 * Generates a steady-tempo playlist of distinct 64-bar songs with bespoke
 * Motif A + Motif B lead melodies for a menu, map, or planet.
 *
 * Every song in the playlist shares the reference sheet's exact `baseTempo` so
 * there is never a mid-planet tempo wobble, while each song gets its own key,
 * chord progressions, unique synthesized 8-bar A/B motifs, and groove
 * pairings. All generated motif patterns are merged into the returned
 * `library`. Different `visitSeed` values yield a fresh soundtrack every visit.
 */
export function buildPlacePlaylist(
  track: TrackChoice,
  visitSeed: number,
  count = DEFAULT_PLAYLIST_COUNT
): PlacePlaylist {
  const baseTempo =
    sheets.find((sheet) => sheet.name === track.sheet)?.tempo ?? DEFAULT_TEMPO
  const generatedSheets: SongSheet[] = []
  let mergedLibrary: Library = baseLibrary

  for (let i = 0; i < count; i++) {
    const { sheet, library } = assembleSongWithMotifs(
      mergedLibrary,
      {
        style: track.style,
        tempo: baseTempo,
        name: `${track.sheet}-gen-${i + 1}`,
      },
      `${visitSeed}-${track.sheet}-${track.style}-${i}`
    )
    // Lock tempo to `baseTempo` verbatim (style presets may apply a tempo scale inside assembleSong).
    generatedSheets.push(
      sheet.tempo === baseTempo ? sheet : { ...sheet, tempo: baseTempo }
    )
    mergedLibrary = library
  }

  return { sheets: generatedSheets, library: mergedLibrary }
}
