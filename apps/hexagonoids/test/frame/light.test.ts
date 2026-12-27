import { WORLDS, type WorldId } from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import { colorOfLatitude } from '../../src/components/hexagonoids/render/lamps'
import { WORLD_LIGHTS } from '../../src/components/hexagonoids/worlds/worldLights'

it('goes from teal to magenta on Home, and is brightest halfway', () => {
  const at = (degrees: number) => colorOfLatitude(WORLD_LIGHTS.home, degrees)
  expect(at(90)).toEqual({ color: [0, 1, 1], intensity: 0 })
  expect(at(0)).toEqual({ color: [0.5, 0.5, 1], intensity: 3.7 })
  expect(at(-90)).toEqual({ color: [1, 0, 1], intensity: 0 })
  expect(at(45)).toEqual({ color: [0.25, 0.75, 1], intensity: 1.85 })
})

describe.each(Object.keys(WORLDS) as WorldId[])('the light of %s', (id) => {
  const light = WORLD_LIGHTS[id]
  const luminance = ([red, green, blue]: readonly number[]) =>
    0.21 * (red ?? 0) + 0.72 * (green ?? 0) + 0.07 * (blue ?? 0)

  it('can be told from every other one', () => {
    for (const [other, { north, south }] of Object.entries(WORLD_LIGHTS)) {
      if (other === id) continue
      const gap = [...north, ...south].reduce(
        (sum, part, i) =>
          sum + Math.abs(part - ([...light.north, ...light.south][i] ?? 0)),
        0
      )
      expect(gap, other).toBeGreaterThan(0.6)
    }
  })

  it('has two strong colours, and a clear one between them', () => {
    const strength = (color: readonly number[]) =>
      1 - Math.min(...color) / Math.max(...color)
    const hueOf = ([red, green, blue]: readonly [number, number, number]) => {
      const across = red - (green + blue) / 2
      return Math.atan2(((green - blue) * Math.sqrt(3)) / 2, across)
    }
    const { north, south } = light
    // The two on the outskirts are icy, and those are paler.
    const least = id === 'pale' || id === 'ultima' ? 0.4 : 0.75
    expect(Math.min(strength(north), strength(south))).toBeGreaterThan(least)
    expect(strength(colorOfLatitude(light, 0).color)).toBeGreaterThan(least / 2)
    const turn = Math.abs(hueOf(north) - hueOf(south)) / (Math.PI / 180)
    const apart = Math.min(turn, 360 - turn)
    expect(apart).toBeGreaterThan(50)
    expect(apart).toBeLessThan(150)
  })

  it('shows white lines on the ground', () => {
    // A white line takes all of it and is as bright as the screen can be, and a lit cell takes 0.6 of it, at 0.35 opacity.
    const { color, intensity } = colorOfLatitude(light, 0)
    expect(luminance(color) * intensity).toBeGreaterThan(1)
    expect(luminance(color) * intensity * 0.6 * 0.35).toBeLessThan(0.75)
  })
})
