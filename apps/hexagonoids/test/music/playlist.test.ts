import { isWorldId, WORLDS } from '@heygrady/hexagonoids-engine'
import { sheets } from '@heygrady/tone-song/outrun'
import { describe, expect, it } from 'vite-plus/test'

import { aimTrack } from '../../src/components/hexagonoids/music/moods'
import { buildPlacePlaylist } from '../../src/components/hexagonoids/music/playlist'

const totalBars = (sections: readonly { bars: number }[]) =>
  sections.reduce((sum, section) => sum + section.bars, 0)

describe('buildPlacePlaylist', () => {
  const home = aimTrack('playing', 'home')

  it('is deterministic for the same visitSeed and track', () => {
    expect(buildPlacePlaylist(home, 123456)).toEqual(
      buildPlacePlaylist(home, 123456)
    )
  })

  it('generates distinct self-contained songs on different visits', () => {
    const a = buildPlacePlaylist(home, 1001)
    const b = buildPlacePlaylist(home, 2002)
    expect(a).not.toEqual(b)
    expect(Object.keys(a[0]?.patterns ?? {}).length).toBeGreaterThan(0)
  })

  it('locks every song in a place playlist to the reference sheet tempo', () => {
    const expectedTempo = sheets.find((s) => s.name === home.sheet)?.tempo
    const playlist = buildPlacePlaylist(home, 4242)
    expect(playlist).toHaveLength(3)
    expect(new Set(playlist.map((s) => s.tempo))).toEqual(
      new Set([expectedTempo])
    )
    expect(playlist.map((s) => s.name)).toEqual([
      `${home.sheet}-gen-1`,
      `${home.sheet}-gen-2`,
      `${home.sheet}-gen-3`,
    ])
  })

  it('builds valid 64-bar songs with local motifs for menus, map, and all 11 worlds', () => {
    const places = [
      aimTrack('menu', 'home'),
      aimTrack('setup', 'home'),
      aimTrack('map', 'home'),
      ...Object.keys(WORLDS)
        .filter(isWorldId)
        .map((id) => aimTrack('playing', id)),
    ]
    for (const track of places) {
      const playlist = buildPlacePlaylist(track, 9001)
      expect(playlist).toHaveLength(3)
      for (const song of playlist) {
        expect(song.sections.length).toBeGreaterThan(0)
        expect(totalBars(song.sections)).toBe(64)
        expect(Object.keys(song.patterns ?? {}).length).toBeGreaterThan(0)
      }
    }
  })
})
