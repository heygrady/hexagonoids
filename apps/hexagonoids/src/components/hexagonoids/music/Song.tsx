import { nightdrive as nightdriveRig } from '@heygrady/tone-session/rigs'
import { Soundtrack } from '@heygrady/tone-session/soundtrack'
import type { Library } from '@heygrady/tone-song'
import { library as baseLibrary, sheets } from '@heygrady/tone-song/outrun'
import { type Component, createMemo } from 'solid-js'

import { GLIDE_TEMPO_BARS, type Moods, type TrackChoice } from './moods'
import { buildPlacePlaylist, type PlacePlaylist } from './playlist'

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

const HUMANIZE = { timing: 0.025, velocity: 0.06 }

/**
 * The live endless generative soundtrack, composed a few bars ahead on its own
 * clock.
 *
 * Uses one consistent signature rig (`nightdriveRig`) so `<RigConsole>` never
 * tears down and remounts synths mid-song. For each menu or planet it caches a
 * fresh per-visit playlist of distinct 64-bar songs with bespoke Motif A/B lead
 * melodies via `assembleSongWithMotifs`, enabling automatic `riser-fx`
 * transitions (`effects`) and subtle groove `humanize`.
 */
const Song: Component<SongProps> = (props) => {
  const seed = Math.floor(performance.timeOrigin)
  const sharedLibrary: Library = {
    patterns: { ...baseLibrary.patterns },
    progressions: { ...baseLibrary.progressions },
  }
  const cache = new Map<string, PlacePlaylist>()

  const playlist = createMemo((): PlacePlaylist => {
    const track = props.track ?? DEFAULT_TRACK
    const key = `${track.sheet}:${track.style}`
    const cached = cache.get(key)
    if (cached !== undefined) return cached
    const generated = buildPlacePlaylist(track, seed)
    Object.assign(sharedLibrary.patterns, generated.library.patterns)
    Object.assign(sharedLibrary.progressions, generated.library.progressions)
    cache.set(key, generated)
    return generated
  })

  return (
    <Soundtrack
      rig={nightdriveRig}
      sheets={playlist().sheets}
      targetSheet={playlist().sheets[0] ?? sheets[0]}
      library={sharedLibrary}
      seed={seed}
      playing={props.playing}
      tempoBars={props.track?.tempoBars}
      moods={props.moods}
      effects={true}
      breathe={true}
      interlock={true}
      timbreDna={true}
      humanize={HUMANIZE}
      volume={props.volume ?? 0}
      onKeyChange={props.onKeyChange}
    />
  )
}

export default Song
