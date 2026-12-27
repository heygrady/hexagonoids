import { Vector3, WORLDS, type WorldId } from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import { createLight } from '../../src/components/hexagonoids/frame/light'
import {
  colorOfLatitude,
  forThings,
} from '../../src/components/hexagonoids/render/lamps'
import { setClock } from '../../src/components/hexagonoids/worlds/solarSystem'
import { WORLD_LIGHTS } from '../../src/components/hexagonoids/worlds/worldLights'

it('goes from teal to magenta on Home, and is brightest halfway', () => {
  const at = (degrees: number) => colorOfLatitude(WORLD_LIGHTS.home, degrees)
  expect(at(90)).toEqual({ color: [0, 1, 1], intensity: 0 })
  expect(at(0)).toEqual({ color: [0.5, 0.5, 1], intensity: 3.7 })
  expect(at(-90)).toEqual({ color: [1, 0, 1], intensity: 0 })
  expect(at(45)).toEqual({ color: [0.25, 0.75, 1], intensity: 1.85 })
})

it('makes a new colour only when it changes, and also over a camera that stands still', () => {
  const lamp = new Vector3(0.6, 0.8, 0)
  const colorsOf = (id: WorldId) => {
    const over = createLight(WORLD_LIGHTS[id])
    const colors = Array.from({ length: 1800 }, (_, i) => {
      setClock(i * 100)
      return over(lamp)
    })
    setClock(0)
    return new Set(colors).size
  }
  expect(colorsOf('home')).toBe(1)
  expect(colorsOf('rust')).toBe(1)
  // The colours of Deep go round once in this time.
  expect(colorsOf('deep')).toBeGreaterThan(20)
  expect(colorsOf('deep')).toBeLessThan(100)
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
      expect(gap, other).toBeGreaterThan(0.5)
    }
  })

  const isOneColor = id === 'brim' || id === 'pale' || id === 'ultima'
  it.runIf(isOneColor)('has one colour', () => {
    const { north, south } = light
    for (const [i, part] of north.entries()) {
      expect(Math.abs(part - (south[i] ?? 0))).toBeLessThan(0.1)
    }
  })

  it.skipIf(isOneColor)(
    'has two strong colours, and a clear one between',
    () => {
      const strength = (color: readonly number[]) =>
        1 - Math.min(...color) / Math.max(...color)
      const hueOf = ([red, green, blue]: readonly [number, number, number]) => {
        const across = red - (green + blue) / 2
        return Math.atan2(((green - blue) * Math.sqrt(3)) / 2, across)
      }
      const { north, south } = light
      expect(Math.min(strength(north), strength(south))).toBeGreaterThan(0.75)
      expect(strength(colorOfLatitude(light, 0).color)).toBeGreaterThan(0.375)
      const turn = Math.abs(hueOf(north) - hueOf(south)) / (Math.PI / 180)
      const apart = Math.min(turn, 360 - turn)
      expect(apart).toBeGreaterThan(45)
      expect(apart).toBeLessThan(150)
    }
  )

  it('shows white lines on the ground', () => {
    // A white line takes all of it and is as bright as the screen can be, and a lit cell takes 0.6 of it, at 0.35 opacity.
    const lamp = colorOfLatitude(light, 0)
    const { color, intensity } =
      light.rig === undefined ? lamp : forThings(lamp)
    expect(luminance(color) * intensity).toBeGreaterThan(1)
    expect(luminance(lamp.color) * intensity * 0.6 * 0.35).toBeLessThan(0.75)
  })
})
