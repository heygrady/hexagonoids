import { Vector3, type WorldId, worldOf } from '@heygrady/hexagonoids-engine'
import { afterEach, describe, expect, it } from 'vite-plus/test'

import { rigOf } from '../../src/components/hexagonoids/frame/bodies'
import { createMap } from '../../src/components/hexagonoids/frame/map'
import { createView, lookAt } from '../../src/components/hexagonoids/frame/view'
import { easeZoom, nextZoom } from '../../src/components/hexagonoids/frame/zoom'
import {
  type BallInstances,
  createLists,
  emptyLists,
} from '../../src/components/hexagonoids/render/instances'
import {
  aroundOf,
  ALL_BODIES,
  type BodyId,
  placeOf,
  radiusOf,
  setClock,
  SUN_RADIUS,
  turnOf,
  WORLD_ORDER,
} from '../../src/components/hexagonoids/worlds/solarSystem'
import { WORLD_LIGHTS } from '../../src/components/hexagonoids/worlds/worldLights'

afterEach(() => setClock(0))

/** After this many seconds all moons are where they were at the start. */
const ALL_ROUND = 1200

const rigAt = (id: BodyId, seconds = 0) => {
  setClock(seconds * 1000)
  const up = new Vector3(0, radiusOf(id) + 5, 0)
  return rigOf(id, up, up, { lamp: 1, poles: 1 })
}
const vector = (part: number | readonly number[] | undefined) => {
  if (typeof part !== 'object') throw new Error('Not a vector')
  const [x = 0, y = 0, z = 0] = part
  return new Vector3(x, y, z)
}

/** A game on a world, with the whole globe in the picture. */
function startOn(id: WorldId) {
  const view = createView(worldOf(id), 1280, 720)
  const map = createMap(view)
  const lists = createLists()
  view.zoom = 'globe'
  easeZoom(view, 60_000)
  return {
    view,
    map,
    fill() {
      emptyLists(lists)
      map.fill(lists)
      return lists.map
    },
    eye: () =>
      new Vector3(0, view.distance, 0).applyRotationQuaternion(view.rotation),
  }
}

/** In which way something is, and how large it looks: half of the angle that it covers. */
function seenFrom(eye: Vector3, { matrices }: BallInstances, radius: number) {
  const [x, y, z] = matrices.subarray(12, 15)
  const way = new Vector3(x, y, z).subtract(eye)
  const scale = Math.hypot(...matrices.subarray(0, 3))
  return {
    way: way.normalizeToNew(),
    half: Math.asin((scale * radius) / way.length()),
  }
}

describe('an eclipse', () => {
  const lightAt = (id: BodyId, seconds: number) =>
    Number(rigAt(id, seconds).light)

  it.each([
    ['brim', 150, 840],
    ['amber', 210, 1080],
  ] as const)(
    'comes over %s once per synodic orbit (%d s sidereal)',
    (id, round, planetRound) => {
      const synodic = Math.round(1 / (1 / round - 1 / planetRound))
      const { eclipse } = WORLD_LIGHTS[id].rig ?? {}
      const light = Array.from({ length: synodic }, (_, i) => lightAt(id, i))
      expect(Math.min(...light)).toBeCloseTo(eclipse ?? NaN)
      expect(Math.max(...light)).toBe(1)
      const dark = light.filter((left) => left < 1).length
      expect(dark).toBeGreaterThan(6)
      expect(dark).toBeLessThan(25)
      // It gets dark and light again, once, and not at a stroke.
      const starts = light.filter(
        (left, i) => left < 1 && light.at(i - 1) === 1
      )
      expect(starts).toHaveLength(1)
      expect(starts[0]).toBeGreaterThan(0.5)
    }
  )

  it.each(['brim', 'amber'] as const)(
    'is there while one sees the planet of %s before the sun',
    (id) => {
      const { view, fill, eye } = startOn(id)
      const planet = aroundOf(id)
      if (planet === undefined) throw new Error('No planet')
      let [dark, lit] = [0, 0]
      for (let seconds = 0; seconds < ALL_ROUND; seconds += 4) {
        const light = lightAt(id, seconds)
        // The sun is behind the globe there, and a step to the side it comes out.
        const back = turnOf(id)
        const { x, y, z, w } = back
        const away = placeOf(id)
          .normalize()
          .applyRotationQuaternion(
            Object.assign(back.clone(), { x: -x, y: -y, z: -z, w })
          )
        const aside = new Vector3(away.z, 0, -away.x)
        lookAt(view, away.addInPlace(aside.scaleInPlace(0.9)))
        const { sun, far } = fill()
        if (sun.count === 0 || far[planet].count === 0) continue
        const [a, b] = [
          seenFrom(eye(), sun, SUN_RADIUS),
          seenFrom(eye(), far[planet], radiusOf(planet)),
        ]
        const off = Math.acos(Math.min(1, Vector3.Dot(a.way, b.way)))
        // One sees them from the camera, and the light falls on the middle of the globe. So the edges are not quite the same.
        const near = 0.03
        if (light < 0.99) {
          dark++
          expect(off).toBeLessThan(a.half + b.half + near)
        } else {
          lit++
          expect(off).toBeGreaterThan(b.half - a.half - near)
        }
      }
      expect(dark).toBeGreaterThan(5)
      expect(lit).toBeGreaterThan(5)
    }
  )

  it('never comes over a world whose moon stands still, or that has none', () => {
    for (const id of ALL_BODIES) {
      if (id === 'brim' || id === 'amber') continue
      for (let seconds = 0; seconds < ALL_ROUND; seconds += 50) {
        expect(lightAt(id, seconds)).toBe(1)
      }
    }
  })
})

describe('the shadow of a moon', () => {
  /** How far the shadow is from the middle of the disc that one sees from the sun, in the radii of the planet. */
  const shadowAt = (id: BodyId, seconds: number) => {
    const { moon, sunWay } = rigAt(id, seconds)
    const [way, sun] = [vector(moon), vector(sunWay)]
    const along = Vector3.Dot(way, sun)
    const off = way.subtract(sun.scale(along)).length() / radiusOf(id)
    return { isBefore: along > 0, off }
  }

  it.each([
    ['magnus', 'brim', 150],
    ['halo', 'amber', 210],
  ] as const)(
    'wanders over %s when %s is before the sun',
    (planet, moon, round) => {
      const { moon: [, , , radius] = [] } = rigAt(planet) as {
        moon?: readonly number[]
      }
      expect(radius).toBe(radiusOf(moon))
      const times = Array.from({ length: round }, (_, i) => i).filter((i) => {
        const { isBefore, off } = shadowAt(planet, i)
        return isBefore && off < 1
      })
      // Slow enough to fly into it and out again, and gone for most of the time.
      expect(times.length).toBeGreaterThan(5)
      expect(times.length).toBeLessThan(round / 3)
      expect((times.at(-1) ?? 0) - (times[0] ?? 0)).toBe(times.length - 1)
      // It is there when the moon is on the side of the sun, and the moon has its eclipse on the other one.
      const middle = times[Math.floor(times.length / 2)] ?? 0
      setClock(middle * 1000)
      expect(placeOf(moon).length()).toBeLessThan(placeOf(planet).length())
      expect(rigAt(moon, middle).light).toBe(1)
    }
  )

  it('falls on no other world', () => {
    for (const id of WORLD_ORDER) {
      if (id === 'magnus' || id === 'halo') continue
      expect(rigAt(id, 100).moon).toEqual([0, 0, 0, 0])
    }
  })
})

describe('the light on the ground', () => {
  it('is that of the lamps on Home and on Haze, and stays so', () => {
    for (const id of WORLD_ORDER) {
      const hasOwn = id !== 'home' && id !== 'haze'
      expect(WORLD_LIGHTS[id].rig !== undefined).toBe(hasOwn)
      expect(startOn(id).fill().ground.count).toBe(hasOwn ? 1 : 0)
    }
  })

  it('goes with the lamps when they go to another world on the map', () => {
    const { view, map, fill } = startOn('brim')
    const power = Number(fill().ground.rig.power)
    view.zoom = 'normal'
    for (let i = 0; i < 3; i++) nextZoom(view, true)
    map.move(1, false)
    expect(map.lit.id).toBe('brim')
    expect(Number(fill().ground.rig.power)).toBeGreaterThan(power)
    expect(vector(fill().ground.rig.north)).toMatchObject(
      vector(WORLD_LIGHTS.brim.north)
    )
    for (let i = 0; i < 4; i++) map.step(-1)
    map.move(1, false)
    expect(map.lit.id).toBe('home')
    expect(fill().ground.count).toBe(0)
  })

  it('has the glow of the planet only on Pale and Brim', () => {
    const glows = ALL_BODIES.filter(
      (id) => vector(rigAt(id).glowNorth).length() > 0
    )
    expect(glows).toEqual(['pale', 'brim'])
    // It comes from where the planet is.
    const { x, y, z } = turnOf('brim')
    expect([x, y, z]).toEqual([0, 0, 0])
    const way = placeOf('magnus').subtract(placeOf('brim')).normalize()
    expect(vector(rigAt('brim').glowWay).x).toBeCloseTo(way.x)
    expect(vector(rigAt('brim').glowWay).z).toBeCloseTo(way.z)
  })

  it('has shadows of rings on Halo, and bands on Magnus', () => {
    const having = (part: 'rings' | 'bands') =>
      ALL_BODIES.filter((id) => Number(rigAt(id)[part]) > 0)
    expect(having('rings')).toEqual(['halo'])
    // A bare moon has the light of its planet, but would look like a small copy of it with those.
    expect(having('bands')).toEqual(['magnus'])
  })

  it('keeps active-planet lighting geostationary as the planet orbits and spins', () => {
    for (const id of ['cinder', 'rust', 'magnus', 'halo'] as const) {
      const start = rigAt(id, 0)
      const later = rigAt(id, 90)
      expect(later.spot).toEqual(start.spot)
      expect(later.power).toBe(start.power)
      expect(later.strength).toBe(start.strength)
      expect(later.axis).toEqual(start.axis)
      expect(later.north).toEqual(start.north)
      expect(later.south).toEqual(start.south)
      expect(later.middle).toEqual(start.middle)
      expect(later.light).toBe(1)
    }
  })
})
