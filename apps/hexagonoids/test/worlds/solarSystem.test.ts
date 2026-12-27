import {
  Quaternion,
  Vector3,
  WORLDS,
  type WorldId,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import { afterEach, describe, expect, it } from 'vite-plus/test'

import {
  aroundOf,
  BARE_BODIES,
  type BodyId,
  clockNow,
  goesRound,
  lightedAs,
  orbitOf,
  passTime,
  placeOf,
  HALO_RINGS,
  radiusOf,
  setClock,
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

afterEach(() => setClock(0))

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

  // In two minutes, one of the moons is on the other side of its planet, and the other one nearly so.
  it.each([0, 50, 100, 150, 200, 250, 300, 350])(
    'leaves room between the bodies, the sun and the rings, after %d seconds',
    (seconds) => {
      setClock(seconds * 1000)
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
    }
  )

  it.each(BODIES)('has %s on its orbit', (id) => {
    const { centre, radius, angle, turn } = orbitOf(id)
    const { x: a, y: b, z: c, w } = turn
    const { x, y, z } = placeOf(id)
      .subtract(centre)
      .applyRotationQuaternion(new Quaternion(-a, -b, -c, w))
    expect(Math.hypot(x, y, z)).toBeCloseTo(radius)
    expect(y).toBeCloseTo(0)
    expect(goesRound(id) || placeOf(id).y === 0).toBe(true)
    expect(x).toBeCloseTo(-Math.cos(angle) * radius)
    expect(z).toBeCloseTo(-Math.sin(angle) * radius)
  })

  it('moves two moons with the time, and nothing else', () => {
    const before = new Map(BODIES.map((id) => [id, placeOf(id)]))
    const moved = () =>
      BODIES.filter((id) => {
        const { x = 0, z = 0 } = before.get(id) ?? {}
        const { x: a, z: b } = placeOf(id)
        return Math.hypot(a - x, b - z) > 1e-6
      })
    expect(moved()).toEqual([])
    passTime(10_000)
    passTime(10_000)
    expect(clockNow()).toBe(20_000)
    expect(moved()).toEqual(['brim', 'amber'])
    expect(BODIES.filter(goesRound)).toEqual(['brim', 'amber'])
    for (const id of moved()) {
      const planet = aroundOf(id)
      if (planet === undefined) throw new Error('No planet')
      const far = placeOf(id).subtract(placeOf(planet)).length()
      expect(far).toBeCloseTo(orbitOf(id).radius)
    }
    // Both have been round after 20 minutes, a whole number of times.
    setClock(1_200_000)
    expect(moved()).toEqual([])
  })

  it('has nothing that lies on its side', () => {
    for (const id of BODIES) {
      const pole = Vector3.Up().applyRotationQuaternion(turnOf(id))
      expect(pole.y).toBeGreaterThan(0.75)
    }
  })
})
