import { isWorldId, WORLDS } from '@heygrady/hexagonoids-engine'
import { createDj } from '@heygrady/tone-session/dj'
import { describe, expect, it } from 'vite-plus/test'

import {
  aimTrack,
  planetSeedSalt,
  stationForTrack,
  SYNTHWAVE_STATIONS,
} from '../../src/components/hexagonoids/music/moods'

describe('planet DJ playlists', () => {
  it('maps menus and all 11 planets strictly onto the 7 synthwave DJ stations', () => {
    expect(stationForTrack(aimTrack('menu', 'home'))).toBe('deep-space')
    expect(stationForTrack(aimTrack('map', 'home'))).toBe('synthwave-fm')
    expect(stationForTrack(aimTrack('setup', 'home'))).toBe('synthwave-fm')

    expect(stationForTrack(aimTrack('playing', 'home'))).toBe('synthwave-fm')
    expect(stationForTrack(aimTrack('playing', 'pale'))).toBe(
      'nightdrive-radio'
    )
    expect(stationForTrack(aimTrack('playing', 'amber'))).toBe(
      'nightdrive-radio'
    )
    expect(stationForTrack(aimTrack('playing', 'haze'))).toBe('tron-grid')
    expect(stationForTrack(aimTrack('playing', 'rust'))).toBe('outrun-arcade')
    expect(stationForTrack(aimTrack('playing', 'magnus'))).toBe('outrun-arcade')
    expect(stationForTrack(aimTrack('playing', 'cinder'))).toBe('solar-flare')
    expect(stationForTrack(aimTrack('playing', 'halo'))).toBe('solar-flare')
    expect(stationForTrack(aimTrack('playing', 'ultima'))).toBe('deep-space')
    expect(stationForTrack(aimTrack('playing', 'deep'))).toBe('tron-grid')
    expect(stationForTrack(aimTrack('playing', 'brim'))).toBe('forge-dark')

    const allowed = new Set<string>(SYNTHWAVE_STATIONS)
    for (const id of Object.keys(WORLDS).filter(isWorldId)) {
      const station = stationForTrack(aimTrack('playing', id))
      expect(allowed.has(station)).toBe(true)
    }
  })

  it('gives planets sharing a station distinct deterministic opening seeds via planetSeedSalt', () => {
    const sharedPairs = [
      ['pale', 'amber'],
      ['haze', 'deep'],
      ['rust', 'magnus'],
      ['cinder', 'halo'],
    ] as const

    for (const [first, second] of sharedPairs) {
      const station = stationForTrack(aimTrack('playing', first))
      expect(stationForTrack(aimTrack('playing', second))).toBe(station)

      const djA = createDj({
        station,
        seed: 1000 + planetSeedSalt(first),
        barsPerTrack: 24,
      })
      const djB = createDj({
        station,
        seed: 1000 + planetSeedSalt(second),
        barsPerTrack: 24,
      })
      expect(djA.snapshot().current.seed).not.toBe(djB.snapshot().current.seed)
    }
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
        expect(dj.snapshot().current.seed).toBe(firstSeed)
        expect(dj.snapshot().pendingHandoff).toBeDefined()
      }
    }
    expect(handedOff).toBe(true)
    expect(dj.snapshot().current.seed).not.toBe(firstSeed)

    dj.setStation('outrun-arcade')
    const afterSwitch = dj.skipNext()
    expect(afterSwitch.stationId).toBe('outrun-arcade')
  })
})
