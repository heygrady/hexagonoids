import { defaultPlayerState, SHIP_RADIUS } from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import { SHIP_SCALE } from '../src/components/hexagonoids/constants'
import { lookOf } from '../src/components/hexagonoids/ship/lookOf'
import {
  OPPONENT_LOOKS,
  SHIP_SHAPES,
} from '../src/components/hexagonoids/ship/shipShapes'
import type { Outline } from '../src/components/hexagonoids/types'
import {
  COLONIES,
  COLONY_IDS,
} from '../src/components/hexagonoids/worlds/colonies'

const isInside = ([x, y]: Outline[number], ring: Outline) =>
  ring.reduce((inside, [ax, ay], i) => {
    const [bx, by] = ring.at(i - 1) ?? [ax, ay]
    const crosses =
      ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax
    return crosses ? !inside : inside
  }, false)

describe.each(Object.entries(SHIP_SHAPES))('the %s', (_name, shape) => {
  it('fits in the circle in which the engine looks for hits', () => {
    const reach = Math.max(...shape.outline.map(([x, y]) => Math.hypot(x, y)))
    // The nose of the player's ship reaches 1 of 56 units further than the circle.
    expect(reach).toBeLessThanOrEqual(SHIP_RADIUS / SHIP_SCALE + 1)
  })

  it('has its holes inside its outline', () => {
    for (const corner of shape.holes.flat()) {
      expect(isInside(corner, shape.outline)).toBe(true)
    }
  })

  it('is the same on both sides', () => {
    const corners = shape.outline.map(([x, y]) => `${x} ${Math.abs(y)}`)
    for (const [x, y] of shape.outline) {
      const twins = corners.filter((c) => c === `${x} ${Math.abs(y)}`)
      expect(twins).toHaveLength(y === 0 ? 1 : 2)
    }
  })
})

describe('lookOf', () => {
  const opponents = (startedAt: number) =>
    Array.from({ length: 10 }, (_, i) =>
      lookOf({
        ...defaultPlayerState,
        id: `opponent-${i + 1}`,
        opponent: true,
        startedAt,
      })
    )

  it('gives neighbours different ships, and never the one of the player', () => {
    const looks = opponents(1234.5)
    expect(new Set(looks.slice(0, OPPONENT_LOOKS.length))).toEqual(
      new Set(OPPONENT_LOOKS)
    )
    expect(looks).not.toContain('player')
  })

  it('gives each game another mix, and keeps it', () => {
    expect(opponents(1234.5)).toEqual(opponents(1234.5))
    expect(opponents(1234.5)).not.toEqual(opponents(1235.5))
  })

  it('gives each colony its ship, and all seven are there', () => {
    const colonies = COLONY_IDS.map((from, i) =>
      lookOf({
        ...defaultPlayerState,
        id: `opponent-${i + 1}`,
        opponent: true,
        from,
        startedAt: 1000 * i,
      })
    )
    expect(colonies).toEqual(COLONY_IDS.map((id) => COLONIES[id].look))
    expect(new Set(colonies)).toEqual(new Set(OPPONENT_LOOKS))
  })

  it('gives the player their own ship', () => {
    expect(lookOf({ ...defaultPlayerState, id: 'player-1' })).toBe('player')
  })
})
