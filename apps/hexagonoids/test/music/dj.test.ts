import { createDj } from '@heygrady/tone-session/dj'
import { describe, expect, it } from 'vite-plus/test'

import {
  aimTrack,
  stationForTrack,
} from '../../src/components/hexagonoids/music/moods'

describe('planet DJ playlists', () => {
  it('maps menus and planets onto infinite DJ stations', () => {
    expect(stationForTrack(aimTrack('menu', 'home'))).toBe('deep-space')
    expect(stationForTrack(aimTrack('map', 'home'))).toBe('deep-space')
    expect(stationForTrack(aimTrack('playing', 'ultima'))).toBe('deep-space')
    expect(stationForTrack(aimTrack('playing', 'pale'))).toBe(
      'nightdrive-radio'
    )
    expect(stationForTrack(aimTrack('playing', 'haze'))).toBe(
      'nightdrive-radio'
    )
    expect(stationForTrack(aimTrack('playing', 'home'))).toBe('tron-grid')
    expect(stationForTrack(aimTrack('playing', 'cinder'))).toBe('solar-flare')
    expect(stationForTrack(aimTrack('playing', 'halo'))).toBe('solar-flare')
    expect(stationForTrack(aimTrack('playing', 'brim'))).toBe('forge-dark')
    expect(stationForTrack(aimTrack('playing', 'rust'))).toBe('forge-dark')
    expect(stationForTrack(aimTrack('playing', 'magnus'))).toBe('outrun-arcade')
  })

  it('hands off Deck A -> Deck B infinitely across bar ticks and station switches', () => {
    const dj = createDj({
      station: 'deep-space',
      seed: 'hexagonoids-test',
      barsPerTrack: 24,
    })
    const firstSeed = dj.snapshot().current.seed

    let handedOff = false
    for (let bar = 0; bar <= 24; bar++) {
      if (dj.onBar(bar)) {
        handedOff = true
        break
      }
    }
    expect(handedOff).toBe(true)
    expect(dj.snapshot().current.seed).not.toBe(firstSeed)

    // Switching station updates the next deck to the new station immediately.
    dj.setStation('outrun-arcade')
    const afterSwitch = dj.skipNext()
    expect(afterSwitch.stationId).toBe('outrun-arcade')
  })
})
