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

  it('moves every planet and moon along its orbit with time', () => {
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
    expect(moved()).toEqual(BODIES)
    expect(BODIES.filter(goesRound)).toEqual(['brim', 'amber'])
    for (const id of BODIES) {
      const planet = aroundOf(id)
      const centre = planet === undefined ? Vector3.Zero() : placeOf(planet)
      const far = placeOf(id).subtract(centre).length()
      expect(far).toBeCloseTo(orbitOf(id).radius)
    }
    // Brim (150s) and Amber (210s) have both been round a whole number of times after 1050 seconds.
    setClock(1_050_000)
    for (const id of ['brim', 'amber'] as const) {
      const planet = aroundOf(id)
      if (planet === undefined) throw new Error('No planet')
      const { x, y, z } = placeOf(id).subtract(placeOf(planet))
      setClock(0)
      const start = placeOf(id).subtract(placeOf(planet))
      setClock(1_050_000)
      expect(x).toBeCloseTo(start.x)
      expect(y).toBeCloseTo(start.y)
      expect(z).toBeCloseTo(start.z)
    }
  })

  it('spins every body around its leaned axis without wobbling', () => {
    const poles = new Map(
      BODIES.map((id) => [id, Vector3.Up().applyRotationQuaternion(turnOf(id))])
    )
    const equators = new Map(
      BODIES.map((id) => [
        id,
        new Vector3(1, 0, 0).applyRotationQuaternion(turnOf(id)),
      ])
    )
    passTime(13_000)
    for (const id of BODIES) {
      const poleNow = Vector3.Up().applyRotationQuaternion(turnOf(id))
      const poleBefore = poles.get(id)
      expect(poleNow.x).toBeCloseTo(poleBefore?.x ?? NaN)
      expect(poleNow.y).toBeCloseTo(poleBefore?.y ?? NaN)
      expect(poleNow.z).toBeCloseTo(poleBefore?.z ?? NaN)

      const eqNow = new Vector3(1, 0, 0).applyRotationQuaternion(turnOf(id))
      const eqBefore = equators.get(id)
      expect(
        eqNow.subtract(eqBefore ?? Vector3.Zero()).length()
      ).toBeGreaterThan(0.05)
      // Equatorial point stays orthogonal to the tilted pole.
      expect(Vector3.Dot(eqNow, poleNow)).toBeCloseTo(0)
    }
  })

  it('orders planet orbital periods from fastest inside to slowest outside', () => {
    const isMoon = (id: WorldId) => MOONS.some(([moon]) => moon === id)
    const planets = WORLD_ORDER.filter((id) => !isMoon(id))
    const speeds = planets.map((id) => {
      setClock(0)
      const a = orbitOf(id).angle
      setClock(10_000)
      return orbitOf(id).angle - a
    })
    for (let i = 1; i < speeds.length; i++) {
      expect(speeds[i]).toBeLessThan(speeds[i - 1] ?? 0)
    }
  })

  it('keeps tidally locked moons facing their parent planet throughout their orbit', () => {
    for (const id of [
      'pale',
      'brim',
      'amber',
      'rime',
      'shoal',
      'thule',
    ] as const) {
      const planet = aroundOf(id)
      if (planet === undefined) throw new Error('No planet')
      const toPlanetFlat = () => {
        const toPlanet = placeOf(planet).subtract(placeOf(id))
        return new Vector3(toPlanet.x, 0, toPlanet.z).normalize()
      }
      // Remove the fixed Z tilt to isolate the moon's Y-axis spin quaternion.
      setClock(0)
      const tilt = turnOf(id)
      const tiltBack = new Quaternion(-tilt.x, -tilt.y, -tilt.z, tilt.w)
      const localFace = toPlanetFlat()
      for (const seconds of [0, 30, 75, 120, 180, 240, 300]) {
        setClock(seconds * 1000)
        const spinOnly = tiltBack.multiply(turnOf(id))
        const facing = localFace.applyRotationQuaternion(spinOnly)
        // Inclined orbits (brim/amber) exhibit small optical libration in longitude.
        const minDot = id === 'brim' || id === 'amber' ? 0.99 : 0.99999
        expect(Vector3.Dot(facing, toPlanetFlat())).toBeGreaterThan(minDot)
      }
    }
  })

  it('has nothing that lies on its side', () => {
    for (const id of BODIES) {
      const pole = Vector3.Up().applyRotationQuaternion(turnOf(id))
      expect(pole.y).toBeGreaterThan(0.75)
    }
  })
})
