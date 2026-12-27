import { nightdrive as nightdriveRig } from '@heygrady/tone-session/rigs'
import { Soundtrack } from '@heygrady/tone-session/soundtrack'
import type { SongSheet } from '@heygrady/tone-song'
import { library, sheets } from '@heygrady/tone-song/outrun'
import { type Component, createMemo } from 'solid-js'

import { GLIDE_TEMPO_BARS, type Moods, type TrackChoice } from './moods'
import { buildPlacePlaylist } from './playlist'

export interface SongProps {
  /** Without it, the music fades out and stands still. Then it goes on where it was. */
  playing: boolean
  moods: Moods
  /** Active sheet, style preset, and tempo glide for `<Soundtrack>`. */
  track?: TrackChoice
  /** Volume in dB (0 dB default; -Infinity mutes). */
  volume?: number
  /** Notifies the host whenever the active generative song's key changes. */
  onKeyChange?: (key: string) => void
}

const DEFAULT_TRACK: TrackChoice = {
  sheet: 'nightdrive-1',
  style: 'nightdrive',
  rig: 'nightdrive',
  tempoBars: GLIDE_TEMPO_BARS,
}

/**
 * The live endless generative soundtrack, composed a few bars ahead on its own
 * clock using `<Soundtrack>`'s default `production="studio"` pipeline.
 *
 * Uses one consistent signature rig (`nightdriveRig`) so `<RigConsole>` never
 * tears down and remounts synths mid-song, and passes the read-only `outrun`
 * library because `assembleSongWithMotifs` attaches bespoke Motif A/B, arp
 * echo, and bass anchor patterns directly onto each self-contained `SongSheet`.
 */
const Song: Component<SongProps> = (props) => {
  const seed = Math.floor(performance.timeOrigin)
  const cache = new Map<string, readonly SongSheet[]>()

  const playlist = createMemo((): readonly SongSheet[] => {
    const track = props.track ?? DEFAULT_TRACK
    const key = `${track.sheet}:${track.style}`
    const cached = cache.get(key)
    if (cached !== undefined) return cached
    const generated = buildPlacePlaylist(track, seed)
    cache.set(key, generated)
    return generated
  })

  return (
    <Soundtrack
      rig={nightdriveRig}
      sheets={playlist()}
      targetSheet={playlist()[0] ?? sheets[0]}
      library={library}
      seed={seed}
      playing={props.playing}
      tempoBars={props.track?.tempoBars}
      moods={props.moods}
      volume={props.volume ?? 0}
      onKeyChange={props.onKeyChange}
    />
  )
}

export default Song
