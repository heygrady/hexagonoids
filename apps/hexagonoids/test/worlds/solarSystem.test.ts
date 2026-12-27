import {
  Vector3,
  WORLDS,
  type WorldId,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import {
  orbitOf,
  placeOf,
  SATURN_RINGS,
  SUN_RADIUS,
  turnOf,
  WORLD_ORDER,
} from '../../src/components/hexagonoids/worlds/solarSystem'

const MOONS: Array<[WorldId, WorldId]> = [
  ['moon', 'earth'],
  ['io', 'jupiter'],
  ['titan', 'saturn'],
]
const distance = (a: WorldId, b: WorldId) =>
  placeOf(a).subtract(placeOf(b)).length()

describe('the solar system', () => {
  it('has every world once, from the sun outwards', () => {
    expect([...WORLD_ORDER].sort()).toEqual(Object.keys(WORLDS).sort())
    const isMoon = (id: WorldId) => MOONS.some(([moon]) => moon === id)
    const planets = WORLD_ORDER.filter((id) => !isMoon(id))
    const far = planets.map((id) => placeOf(id).length())
    expect(far).toEqual(far.toSorted((a, b) => a - b))
    for (const [moon, planet] of MOONS) {
      expect(WORLD_ORDER.indexOf(moon)).toBe(WORLD_ORDER.indexOf(planet) + 1)
    }
  })

  it('has each moon nearer to its planet than anything else', () => {
    for (const [moon, planet] of MOONS) {
      const others = WORLD_ORDER.filter((id) => id !== moon && id !== planet)
      const nearest = Math.min(...others.map((id) => distance(moon, id)))
      expect(distance(moon, planet)).toBeLessThan(nearest)
    }
  })

  it('leaves room between the worlds, the sun and the rings', () => {
    for (const [i, a] of WORLD_ORDER.entries()) {
      const { radius } = worldOf(a)
      expect(placeOf(a).length()).toBeGreaterThan(SUN_RADIUS + radius + 2)
      for (const b of WORLD_ORDER.slice(i + 1)) {
        const both = radius + worldOf(b).radius
        expect(distance(a, b)).toBeGreaterThan(both + 1)
      }
    }
    const widest = Math.max(...SATURN_RINGS)
    expect(Math.min(...SATURN_RINGS)).toBeGreaterThan(worldOf('saturn').radius)
    const room = distance('titan', 'saturn') - worldOf('titan').radius
    expect(widest).toBeLessThan(room)
  })

  it.each(WORLD_ORDER)('has %s on its orbit', (id) => {
    const { centre, radius, angle } = orbitOf(id)
    const { x, y, z } = placeOf(id).subtract(centre)
    expect(Math.hypot(x, y, z)).toBeCloseTo(radius)
    expect(y).toBe(0)
    expect(x).toBeCloseTo(-Math.cos(angle) * radius)
    expect(z).toBeCloseTo(-Math.sin(angle) * radius)
  })

  it('has no world that lies on its side', () => {
    for (const id of WORLD_ORDER) {
      const pole = Vector3.Up().applyRotationQuaternion(turnOf(id))
      expect(pole.y).toBeGreaterThan(0.8)
    }
  })
})
