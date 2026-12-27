import type { MusicCue } from '@heygrady/tone-session'
import { nightdrive as nightdriveRig } from '@heygrady/tone-session/rigs'
import { Soundtrack } from '@heygrady/tone-session/soundtrack'
import type { SongSheet } from '@heygrady/tone-song'
import { sheets } from '@heygrady/tone-song/outrun'
import { nightdrivePack } from '@heygrady/tone-song/packs'
import { type Component, createMemo } from 'solid-js'

import { GLIDE_TEMPO_BARS, type Moods, type TrackChoice } from './moods'
import { buildPlacePlaylist } from './playlist'

export interface SongProps {
  /** Without it, the music fades out and stands still. Then it goes on where it was. */
  playing: boolean
  moods: Moods
  /** Semantic Music Director cue (menus calm, pauses breather, gameplay cruise/build/peak). */
  cue?: MusicCue
  /** Active sheet, style preset, and tempo glide for `<Soundtrack>`. */
  track?: TrackChoice
  /** Optional session seed (defaults to `performance.timeOrigin`). */
  seed?: number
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
 * clock using `<Soundtrack>`'s default `production="studio"` pipeline and
 * `nightdrivePack` fallback library.
 *
 * Uses one consistent signature rig (`nightdriveRig`) so `<RigConsole>` never
 * tears down and remounts synths mid-song.
 */
const Song: Component<SongProps> = (props) => {
  const defaultSeed = Math.floor(performance.timeOrigin)
  const seed = () => props.seed ?? defaultSeed
  const cache = new Map<string, readonly SongSheet[]>()

  const playlist = createMemo((): readonly SongSheet[] => {
    const track = props.track ?? DEFAULT_TRACK
    const currentSeed = seed()
    const key = `${currentSeed}:${track.sheet}:${track.style}`
    const cached = cache.get(key)
    if (cached !== undefined) return cached
    const generated = buildPlacePlaylist(track, currentSeed)
    cache.set(key, generated)
    return generated
  })

  return (
    <Soundtrack
      rig={nightdriveRig}
      pack={nightdrivePack}
      sheets={playlist()}
      targetSheet={playlist()[0] ?? sheets[0]}
      seed={seed()}
      playing={props.playing}
      tempoBars={props.track?.tempoBars}
      cue={props.cue}
      moods={props.moods}
      volume={props.volume ?? 0}
      onKeyChange={props.onKeyChange}
    />
  )
}

export default Song
