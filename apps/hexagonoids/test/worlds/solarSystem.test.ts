import {
  Vector3,
  WORLDS,
  type WorldId,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import {
  BARE_BODIES,
  type BodyId,
  lightedAs,
  orbitOf,
  placeOf,
  HALO_RINGS,
  radiusOf,
  SUN_RADIUS,
  turnOf,
  WORLD_ORDER,
} from '../../src/components/hexagonoids/worlds/solarSystem'

const MOONS: Array<[WorldId, WorldId]> = [
  ['pale', 'home'],
  ['brim', 'magnus'],
  ['amber', 'halo'],
]
const BODIES: BodyId[] = [...WORLD_ORDER, ...BARE_BODIES]
const distance = (a: BodyId, b: BodyId) =>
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

  it('has bare bodies near the world that lights them, and none is as large', () => {
    expect(BARE_BODIES.map(lightedAs)).toEqual([
      'rust',
      'rust',
      'magnus',
      'deep',
      'ultima',
    ])
    for (const id of BARE_BODIES) {
      const world = lightedAs(id)
      expect(radiusOf(id)).toBeLessThan(radiusOf(world))
      for (const other of BODIES) {
        if (other === id || BARE_BODIES.some((bare) => bare === other)) continue
        expect(distance(id, world)).toBeLessThanOrEqual(distance(id, other))
      }
    }
  })

  it('leaves room between the bodies, the sun and the rings', () => {
    for (const [i, a] of BODIES.entries()) {
      const radius = radiusOf(a)
      expect(placeOf(a).length()).toBeGreaterThan(SUN_RADIUS + radius + 2)
      for (const b of BODIES.slice(i + 1)) {
        expect(distance(a, b)).toBeGreaterThan(radius + radiusOf(b) + 1)
      }
    }
    const widest = Math.max(...HALO_RINGS)
    expect(Math.min(...HALO_RINGS)).toBeGreaterThan(worldOf('halo').radius)
    const room = distance('amber', 'halo') - worldOf('amber').radius
    expect(widest).toBeLessThan(room)
  })

  it.each(BODIES)('has %s on its orbit', (id) => {
    const { centre, radius, angle } = orbitOf(id)
    const { x, y, z } = placeOf(id).subtract(centre)
    expect(Math.hypot(x, y, z)).toBeCloseTo(radius)
    expect(y).toBe(0)
    expect(x).toBeCloseTo(-Math.cos(angle) * radius)
    expect(z).toBeCloseTo(-Math.sin(angle) * radius)
  })

  it('has nothing that lies on its side', () => {
    for (const id of BODIES) {
      const pole = Vector3.Up().applyRotationQuaternion(turnOf(id))
      expect(pole.y).toBeGreaterThan(0.75)
    }
  })
})
