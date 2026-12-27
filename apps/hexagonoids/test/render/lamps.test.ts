import type { WorldId } from '@heygrady/hexagonoids-engine'
import { afterEach, describe, expect, it } from 'vite-plus/test'

import {
  axisOf,
  colorOfLatitude,
  forThings,
  hueAt,
  lampLight,
} from '../../src/components/hexagonoids/render/lamps'
import { setClock } from '../../src/components/hexagonoids/worlds/solarSystem'
import {
  type LightColor,
  WORLD_LIGHTS,
} from '../../src/components/hexagonoids/worlds/worldLights'

afterEach(() => setClock(0))

/** The light over a world from its south pole to its north pole. */
const allOver = (id: WorldId) =>
  Array.from({ length: 401 }, (_, i) =>
    hueAt(WORLD_LIGHTS[id], (i - 200) / 200)
  )
const gap = (a: LightColor, b: LightColor) =>
  a.reduce((sum, part, i) => sum + Math.abs(part - (b[i] ?? 0)), 0)

describe('the light over a latitude', () => {
  it('has the two colours of the world at its poles', () => {
    for (const id of ['home', 'haze', 'rust', 'cinder', 'deep'] as const) {
      const { north, south } = WORLD_LIGHTS[id]
      expect(gap(hueAt(WORLD_LIGHTS[id], 1), north)).toBeCloseTo(0)
      expect(gap(hueAt(WORLD_LIGHTS[id], -1), south)).toBeCloseTo(0)
    }
  })

  it('has a third one on the equator of Cinder and Deep', () => {
    for (const id of ['cinder', 'deep'] as const) {
      const light = WORLD_LIGHTS[id]
      expect(hueAt(light, 0)).toEqual(light.rig?.middle)
    }
  })

  it('changes on Rust in a narrow stripe, and on Home all the way', () => {
    const wide = (id: WorldId) => {
      const { north, south } = WORLD_LIGHTS[id]
      const between = allOver(id).filter(
        (color) => gap(color, north) > 0.05 && gap(color, south) > 0.05
      )
      return between.length / 401
    }
    expect(wide('rust')).toBeLessThan(0.1)
    expect(wide('home')).toBeGreaterThan(0.9)
  })

  it('goes back and forth between two colours on Magnus', () => {
    const { north, south } = WORLD_LIGHTS.magnus
    const nearer = allOver('magnus').map(
      (color) => gap(color, north) < gap(color, south)
    )
    const changes = nearer.filter((is, i) => i > 0 && is !== nearer[i - 1])
    expect(changes.length).toBeGreaterThan(5)
  })
})

describe('the way to the northern colour', () => {
  it('is north, and leans to one side on Deep and goes round', () => {
    expect(axisOf(WORLD_LIGHTS.rust)).toMatchObject({ x: 0, y: 1, z: 0 })
    const { lean = 0, round = 1 } = WORLD_LIGHTS.deep.rig ?? {}
    const at = (seconds: number) => {
      setClock(seconds * 1000)
      return axisOf(WORLD_LIGHTS.deep)
    }
    const [first, half, whole] = [at(0), at(round / 2), at(round)]
    expect(first.length()).toBeCloseTo(1)
    expect(first.y).toBeCloseTo(Math.cos((lean * Math.PI) / 180))
    expect(half.x).toBeCloseTo(-first.x)
    expect(half.z).toBeCloseTo(-first.z)
    expect(whole.x).toBeCloseTo(first.x)
  })

  it('gives the lamp its colour, whatever the latitude', () => {
    const { north, south } = WORLD_LIGHTS.deep
    const axis = axisOf(WORLD_LIGHTS.deep)
    const over = lampLight(WORLD_LIGHTS.deep, axis)
    const below = lampLight(WORLD_LIGHTS.deep, axis.scale(-1))
    expect(gap(over.color, north)).toBeCloseTo(0)
    expect(gap(below.color, south)).toBeCloseTo(0)
  })
})

describe('the light on ships, rocks, shots and numbers', () => {
  it('has some white in it where the colour is dark to the eye', () => {
    const { south } = WORLD_LIGHTS.brim
    const { color, intensity } = forThings({ color: south, intensity: 3 })
    expect(intensity).toBe(3)
    const added = color.map((part, i) => part - (south[i] ?? 0))
    expect(Math.min(...added)).toBeGreaterThanOrEqual(0)
    expect(Math.max(...added)).toBeGreaterThan(0.1)
  })

  it('stays as it is where that is bright enough', () => {
    const light = colorOfLatitude(WORLD_LIGHTS.halo, 45)
    expect(gap(forThings(light).color, light.color)).toBe(0)
  })
})
