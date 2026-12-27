import { nightdrive as nightdriveRig } from '@heygrady/tone-session/rigs'
import { Soundtrack } from '@heygrady/tone-session/soundtrack'
import { library, sheets } from '@heygrady/tone-song/outrun'
import { type Component, createMemo } from 'solid-js'

import type { Moods, TrackChoice } from './moods'

export interface SongProps {
  /** Without it, the music fades out and stands still. Then it goes on where it was. */
  playing: boolean
  moods: Moods
  /** Active sheet, style preset, and tempo glide for `<Soundtrack>`. */
  track?: TrackChoice
  /** Volume in dB (0 dB default; -Infinity mutes). */
  volume?: number
}

/**
 * The live endless soundtrack, composed a few bars ahead on its own clock.
 *
 * Uses one consistent signature rig (`nightdriveRig`) so `<RigConsole>` never
 * tears down and remounts synths mid-song, and passes only the active sheet in
 * `sheets` so `startSong` loops it endlessly at a steady BPM with fresh
 * variations until the player changes screen or travels to another world.
 */
const Song: Component<SongProps> = (props) => {
  const seed = Math.floor(performance.timeOrigin)
  const activeSheet = createMemo(
    () => sheets.find((item) => item.name === props.track?.sheet) ?? sheets[0]
  )
  const activeSheets = createMemo(() => {
    const current = activeSheet()
    return current === undefined ? sheets : [current]
  })

  return (
    <Soundtrack
      rig={nightdriveRig}
      sheets={activeSheets()}
      targetSheet={activeSheet()}
      library={library}
      seed={seed}
      playing={props.playing}
      style={props.track?.style}
      tempoBars={props.track?.tempoBars}
      moods={props.moods}
      volume={props.volume ?? 0}
    />
  )
}

export default Song
