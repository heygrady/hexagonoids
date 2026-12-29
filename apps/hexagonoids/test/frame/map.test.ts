import {
  HOME,
  type Quaternion,
  Vector3,
  type World,
  type WorldId,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import { createMap } from '../../src/components/hexagonoids/frame/map'
import {
  createView,
  lookAt,
  moveTo,
  tiltAt,
} from '../../src/components/hexagonoids/frame/view'
import { easeZoom, nextZoom } from '../../src/components/hexagonoids/frame/zoom'
import {
  type CameraPlace,
  FIELD_OF_VIEW,
  MAP_BRIGHTNESS,
  mapDistance,
} from '../../src/components/hexagonoids/render/camera'
import {
  createLists,
  emptyLists,
} from '../../src/components/hexagonoids/render/instances'
import {
  ALL_BODIES,
  type BodyId,
  passTime,
  placeOf,
  radiusOf,
  setClock,
  turnOf,
  WORLD_ORDER,
} from '../../src/components/hexagonoids/worlds/solarSystem'

const FRAME = 1000 / 120
const [WIDTH, HEIGHT] = [1280, 720]

const inverse = (q: Quaternion) => {
  const { x, y, z, w } = q
  return Object.assign(q.clone(), { x: -x, y: -y, z: -z, w })
}

/** The camera over a globe, and the map around it. */
function start(world: World = HOME) {
  const view = createView(world, WIDTH, HEIGHT)
  const map = createMap(view)
  const lists = createLists()
  const fly = (milliseconds: number, glides = true) => {
    for (let time = 0; time < milliseconds; time += FRAME) {
      easeZoom(view, FRAME)
      map.move(FRAME, glides)
    }
  }
  /** From the normal view to the map, as the key does it. */
  const open = () => {
    for (let i = 0; i < 3; i++) nextZoom(view, true)
  }
  /** Where something in the scene is on the screen: 1 is the edge at the right, and at the top. */
  const onScreen = (point: Vector3) => {
    const { rotation, distance, focus } = map.camera()
    const { x, y, z } = point
      .subtract(Object.assign(Vector3.Zero(), focus))
      .applyRotationQuaternion(inverse(rotation))
    const half = Math.tan(FIELD_OF_VIEW / 2) * (distance - y)
    return { x: (-x * HEIGHT) / WIDTH / half, y: -z / half, isBefore: half > 0 }
  }
  const fill = () => {
    emptyLists(lists)
    map.fill(lists)
    return lists.map
  }
  return { view, map, fly, open, onScreen, fill }
}

/** Where the instance of a list is that has only one. */
function placeIn({ matrices }: { matrices: Float32Array }) {
  const [x, y, z] = matrices.subarray(12, 15)
  return new Vector3(x, y, z)
}

describe('without the map', () => {
  it('is the camera of the game, and adds nothing but the sky', () => {
    const { view, map, fly, fill } = start()
    fly(500)
    const { rotation, distance } = view
    expect(map.camera()).toEqual({ rotation, distance, tilt: tiltAt(view) })
    expect(map.camera().rotation).toBe(rotation)
    expect(map.overGlobe()).toEqual({ rotation, distance })
    expect(map.stand()).toBeUndefined()
    expect(map).toMatchObject({ things: 1, glow: 1, isShown: false })
    expect(map.lit).toBe(HOME)
    expect(fill().signs.count).toBe(0)
    // Over the poles the ground is all that one sees of Home, and no list has anything.
    lookAt(view, { x: 0, y: 1, z: 0 })
    const { far, rocks, ships, things, ...others } = fill()
    for (const { count } of [
      ...Object.values(far),
      ...rocks,
      ...Object.values(ships),
      ...things,
      ...Object.values(others),
    ]) {
      expect(count).toBe(0)
    }
  })

  it('has no other world to go to', () => {
    const { map } = start()
    map.step(1)
    expect(map.chosen).toBe(HOME)
  })
})

describe('the sky', () => {
  /** Many places on the globe. */
  const PLACES = Array.from({ length: 150 }, (_, i) => {
    const y = 1 - (2 * i + 1) / 150
    const across = Math.sqrt(1 - y * y)
    return { x: Math.cos(i * 2.4) * across, y, z: Math.sin(i * 2.4) * across }
  })
  const eyeOf = ({ rotation, distance }: CameraPlace) =>
    new Vector3(0, distance, 0).applyRotationQuaternion(rotation)

  it.each(WORLD_ORDER)(
    'has the bodies where the map has them, from %s',
    (id) => {
      const { view, map, fill } = start(worldOf(id))
      const seen = new Set<BodyId>()
      for (const zoom of ['normal', 'further', 'globe'] as const) {
        view.zoom = zoom
        easeZoom(view, 60_000)
        for (const place of PLACES) {
          lookAt(view, place)
          const { far, circles, signs } = fill()
          const eye = eyeOf(map.camera())
          expect(signs.count).toBe(0)
          expect(circles.count).toBeLessThan(10)
          expect(far[id].count).toBe(0)
          for (const other of ALL_BODIES) {
            const list = far[other]
            if (list.count === 0) continue
            seen.add(other)
            const way = placeIn(list).subtract(eye)
            const scale = Math.hypot(...list.matrices.subarray(0, 3))
            // Behind the globe, or a shot at the horizon would be behind the body.
            const nearest = way.length() - scale * radiusOf(other)
            expect(nearest).toBeGreaterThan(view.distance + view.world.radius)
            const onMap = placeOf(other).subtract(placeOf(id))
            const { x, y, z } = onMap
              .applyRotationQuaternion(inverse(turnOf(id)))
              .normalize()
            const there = way.normalizeToNew()
            expect(there.x).toBeCloseTo(x)
            expect(there.y).toBeCloseTo(y)
            expect(there.z).toBeCloseTo(z)
          }
        }
      }
      // The nearest of all is one of those that one sees.
      const nearest = ALL_BODIES.filter((other) => other !== id).toSorted(
        (a, b) =>
          placeOf(a).subtract(placeOf(id)).length() -
          placeOf(b).subtract(placeOf(id)).length()
      )[0]
      expect(nearest !== undefined && seen.has(nearest)).toBe(true)
    }
  )

  it('has less light than the game, and its lit cells are gone on the map', () => {
    const { map, view, fly, open, fill } = start()
    const look = () => {
      const { far } = fill()
      const [cells = 0, , , opacity = 0] = far.pale.colors
      return { cells, opacity, count: far.pale.count }
    }
    view.zoom = 'globe'
    easeZoom(view, 60_000)
    const place = PLACES.find((each) => {
      lookAt(view, each)
      return look().count === 1
    })
    expect(place).toBeDefined()
    const inSky = look()
    expect(inSky.cells).toBe(1)
    view.zoom = 'normal'
    open()
    fly(5000)
    expect(map.isShown).toBe(true)
    const onMap = look()
    expect(onMap.cells).toBeCloseTo(0)
    expect(inSky.opacity).toBeLessThan(onMap.opacity)
  })

  it('has rings around Halo, and none of them in front of the game', () => {
    const { view, map, fly, open, fill } = start(worldOf('halo'))
    view.zoom = 'globe'
    easeZoom(view, 60_000)
    const front = () => {
      const { circles } = fill()
      expect(circles.count).toBeGreaterThan(0)
      return circles.matrices[3]
    }
    expect(front()).toBe(1)
    view.zoom = 'normal'
    open()
    fly(5000)
    expect(map.isShown).toBe(true)
    // On the map one sees them from outside.
    expect(front()).toBeCloseTo(0)
  })

  it('turns into the map without a jump', () => {
    const { view, map, fly, onScreen, fill } = start()
    view.zoom = 'globe'
    easeZoom(view, 60_000)
    nextZoom(view, true)
    const last = new Map<BodyId, ReturnType<typeof onScreen>>()
    let most = 0
    for (let i = 0; i < 400; i++) {
      fly(FRAME)
      const { far } = fill()
      for (const id of ALL_BODIES) {
        if (far[id].count === 0) continue
        const spot = onScreen(placeIn(far[id]))
        const before = last.get(id)
        last.set(id, spot)
        const isInView = ({ x, y, isBefore }: typeof spot) =>
          isBefore && Math.abs(x) < 1 && Math.abs(y) < 1
        if (before === undefined || !isInView(before) || !isInView(spot)) {
          continue
        }
        most = Math.max(most, Math.hypot(spot.x - before.x, spot.y - before.y))
      }
    }
    expect(map.isShown).toBe(true)
    expect(most).toBeGreaterThan(0.005)
    expect(most).toBeLessThan(0.15)
  })
})

describe('the flight', () => {
  it('starts and ends at the camera of the game, and never jumps', () => {
    const { view, map, fly } = start()
    nextZoom(view, true)
    nextZoom(view, true)
    fly(3000)
    const place = () => {
      const { rotation, distance, focus } = map.camera()
      return new Vector3(0, distance, 0)
        .applyRotationQuaternion(rotation)
        .addInPlace(Object.assign(Vector3.Zero(), focus))
    }
    const steps: number[] = []
    let last = place()
    const watch = (milliseconds: number) => {
      for (let time = 0; time < milliseconds; time += FRAME) {
        fly(FRAME)
        const next = place()
        steps.push(next.subtract(last).length())
        last = next
      }
    }
    nextZoom(view, true)
    expect(map.isOpen).toBe(true)
    watch(3000)
    expect(map.camera().distance).toBeCloseTo(mapDistance(HOME), 1)
    nextZoom(view, true)
    expect(map.isOpen).toBe(false)
    watch(3000)
    expect(map.isShown).toBe(false)
    expect(map.camera().distance).toBe(view.distance)
    // It goes about 95 units each way.
    expect(Math.max(...steps)).toBeLessThan(4)
  })

  it.each(['rust', 'brim', 'amber'] as const)(
    'comes down to %s without a jump, while it moves along its orbit',
    (id) => {
      const { view, map, fly, open } = start()
      const goOn = (milliseconds: number) => {
        for (let time = 0; time < milliseconds; time += FRAME) {
          passTime(FRAME)
          fly(FRAME)
        }
      }
      open()
      fly(1300)
      map.goTo(id)
      fly(2200)
      moveTo(view, worldOf(id))
      view.zoom = 'normal'
      goOn(1000)
      let last = map.camera().focus ?? { x: 0, y: 0, z: 0 }
      const steps: number[] = []
      while (map.isShown) {
        goOn(FRAME)
        const { x, y, z } = map.camera().focus ?? { x: 0, y: 0, z: 0 }
        steps.push(Math.hypot(x - last.x, y - last.y, z - last.z))
        last = { x, y, z }
      }
      expect(steps.length).toBeGreaterThan(10)
      expect(steps.at(-1)).toBeLessThan(0.01)
      setClock(0)
    }
  )

  it('knows which side of the globe it sees', () => {
    const { map, fly, open } = start()
    open()
    for (let i = 0; i < 20; i++) {
      fly(100)
      const { rotation, distance, focus } = map.camera()
      const eye = new Vector3(0, distance, 0)
        .applyRotationQuaternion(rotation)
        .addInPlace(Object.assign(Vector3.Zero(), focus))
      const over = map.overGlobe()
      const { x, y, z } = new Vector3(
        0,
        over.distance,
        0
      ).applyRotationQuaternion(over.rotation)
      expect(x).toBeCloseTo(eye.x)
      expect(y).toBeCloseTo(eye.y)
      expect(z).toBeCloseTo(eye.z)
    }
  })

  it('is as fast at any frame rate', () => {
    const [slow, fast] = [start(), start()]
    slow.open()
    fast.open()
    for (let i = 0; i < 30; i++) {
      slow.map.move(1000 / 60, true)
      for (let k = 0; k < 4; k++) fast.map.move(1000 / 240, true)
    }
    const { distance } = slow.map.camera()
    expect(distance).toBeCloseTo(fast.map.camera().distance, 3)
  })

  it('is over at once for people who want less motion', () => {
    const { view, map, fly, open } = start()
    open()
    fly(FRAME, false)
    expect(map.camera().distance).toBeCloseTo(mapDistance(HOME), 2)
    map.step(1)
    fly(FRAME, false)
    expect(map.lit).toEqual(worldOf('pale'))
    expect(map.camera().distance).toBeCloseTo(mapDistance(worldOf('pale')), 2)
    nextZoom(view, true)
    fly(FRAME, false)
    expect(map.isShown).toBe(false)
  })

  it('has no ships and rocks that flicker far away', () => {
    const { map, fly, open } = start()
    open()
    fly(100)
    expect(map.things).toBeGreaterThan(0)
    expect(map.things).toBeLessThan(1)
    fly(1000)
    expect(map.things).toBe(0)
  })
})

describe('from world to world', () => {
  it('goes outwards and back, and stops at the ends', () => {
    const { map, open } = start()
    open()
    const visit = (by: 1 | -1) =>
      WORLD_ORDER.map(() => {
        map.step(by)
        return map.chosen.id
      })
    expect(visit(1).at(-1)).toBe('ultima')
    const back: WorldId[] = visit(-1)
    expect(back.slice(0, -1)).toEqual(WORLD_ORDER.toReversed().slice(1))
    expect(back.at(-1)).toBe('cinder')
  })

  it.each(WORLD_ORDER)('shows %s, its name and its neighbours', (id) => {
    const { map, fly, open, onScreen, fill } = start()
    open()
    while (map.chosen.id !== id) {
      const isFurther =
        WORLD_ORDER.indexOf(id) > WORLD_ORDER.indexOf(map.chosen.id)
      map.step(isFurther ? 1 : -1)
    }
    fly(5000)
    const middle = map.stand()?.place ?? Vector3.Zero()
    const { x, y } = onScreen(middle)
    expect(Math.abs(x)).toBeLessThan(0.35)
    expect(Math.abs(y)).toBeLessThan(0.35)

    const { signs, far, circles } = fill()
    expect(signs.count).toBeGreaterThan(5)
    expect(signs.count).toBeLessThan(signs.matrices.length / 16)
    expect(circles.count).toBeLessThan(circles.matrices.length / 16)
    for (let i = 0; i < signs.count; i++) {
      const place = placeIn({ matrices: signs.matrices.subarray(i * 16) })
      const letter = onScreen(place)
      expect(Math.abs(letter.x)).toBeLessThan(0.95)
      if (id === 'brim') {
        // It is behind its planet, and to the right.
        expect(letter.x).toBeGreaterThan(x + 0.05)
        expect(Math.abs(letter.y - y)).toBeLessThan(0.1)
        continue
      }
      // Below the world, with room for one more line under it.
      expect(letter.y).toBeLessThan(y - 0.05)
      expect(letter.y).toBeGreaterThan(-0.8)
    }

    // One sees where to go next, at least a part of it.
    const at = WORLD_ORDER.indexOf(id)
    for (const next of [WORLD_ORDER[at - 1], WORLD_ORDER[at + 1]]) {
      if (next === undefined) continue
      const there = placeOf(next)
        .subtract(placeOf('home'))
        .applyRotationQuaternion(inverse(turnOf('home')))
      const { isBefore, ...spot } = onScreen(there)
      expect(isBefore).toBe(true)
      expect(Math.abs(spot.x)).toBeLessThan(1.15)
      expect(Math.abs(spot.y)).toBeLessThan(1.15)
    }
    expect(far[id].count).toBe(0)
    const others = WORLD_ORDER.filter((other) => far[other].count === 1)
    expect(others).toHaveLength(WORLD_ORDER.length - 1)
  })

  it.each([
    ['brim', 'magnus', 300],
    ['amber', 'halo', 400],
  ] as const)(
    'shows %s and its name beside %s, wherever on its orbit it is',
    (moon, planet, round) => {
      for (let part = 0; part < 1; part += 1 / 24) {
        setClock(part * round * 1000)
        // From Home, or without motion from the moon itself.
        const isThere = Math.round(part * 24) % 2 === 1
        const from = worldOf(isThere ? moon : 'home')
        const { map, fly, open, onScreen, fill } = start(from)
        open()
        fly(FRAME, !isThere)
        map.goTo(moon)
        map.note = 'World 10 of 10'
        fly(5000)
        const camera = map.camera()
        const eye = new Vector3(0, camera.distance, 0)
          .applyRotationQuaternion(camera.rotation)
          .addInPlace(Object.assign(Vector3.Zero(), camera.focus))
        const { far, signs } = fill()
        /** How far a point of the screen is from the edge of a body, in halves of its height. */
        const beside = (place: Vector3, radius: number) => {
          const middle = onScreen(place)
          const half = Math.tan(FIELD_OF_VIEW / 2)
          const size = radius / half / place.subtract(eye).length()
          return ({ x, y }: { x: number; y: number }) =>
            Math.hypot(((x - middle.x) * WIDTH) / HEIGHT, y - middle.y) - size
        }
        const here = map.stand()?.place ?? Vector3.Zero()
        const fromPlanet = beside(placeIn(far[planet]), radiusOf(planet))
        const fromMoon = beside(here, radiusOf(moon))
        const size = -fromMoon(onScreen(here))
        expect(fromPlanet(onScreen(here))).toBeGreaterThan(size * 0.9)
        expect(signs.count).toBeGreaterThan(5)
        for (let i = 0; i < signs.count; i++) {
          const matrices = signs.matrices.subarray(i * 16)
          const letter = onScreen(placeIn({ matrices }))
          expect(fromPlanet(letter)).toBeGreaterThan(0)
          expect(fromMoon(letter)).toBeGreaterThan(0)
          expect(Math.abs(letter.x)).toBeLessThan(0.95)
        }
      }
      setClock(0)
    }
  )

  it('fades the name of a moon below it when that comes out from behind its planet', () => {
    // At 63s on a 150s orbit, Brim is just behind Magnus (175.2 deg) and crosses to the left shortly after.
    setClock(63_000)
    const { map, fly, open, onScreen, fill } = start(worldOf('brim'))
    open()
    fly(5000)
    const look = () => {
      const { signs } = fill()
      const middle = onScreen(map.stand()?.place ?? Vector3.Zero())
      const letter = onScreen(placeIn(signs))
      const strength = signs.count === 0 ? 0 : signs.colors[3]
      return { isBelow: letter.y < middle.y - 0.15, strength }
    }
    const first = look()
    expect(first.strength).toBeGreaterThan(0.9)
    const all: Array<ReturnType<typeof look>> = []
    const step = FRAME * 2
    for (let i = 0; i < 16000 / step; i++) {
      passTime(step)
      fly(step)
      all.push(look())
    }
    expect(first.isBelow).toBe(false)
    expect(all.at(-1)?.isBelow).toBe(true)
    expect(all.at(-1)?.strength).toBeGreaterThan(0.9)
    const sides = all.map(({ isBelow, strength }, i) => {
      const before = all[i - 1] ?? first
      expect(Math.abs(strength - before.strength)).toBeLessThan(0.1)
      return strength > 0 && before.strength > 0 && isBelow !== before.isBelow
    })
    expect(sides).not.toContain(true)
    setClock(0)
  }, 30_000)

  it('gives the lamps to another world when the cells of this one are dark', () => {
    const { map, fly, open, fill } = start()
    open()
    fly(3000)
    map.step(1)
    fly(50)
    expect(map.chosen.id).toBe('pale')
    expect(map.lit.id).toBe('home')
    expect(map.glow).toBeGreaterThan(0.01)
    expect(fill().far.pale.count).toBe(1)
    fly(1000)
    expect(map.lit.id).toBe('pale')
    expect(map.glow).toBeLessThan(0.01)
    expect(map.stand()?.brightness).toBeCloseTo(MAP_BRIGHTNESS, 2)

    map.step(-1)
    fly(FRAME)
    // The lamps are back before the cells light up.
    fly(200)
    expect(map.lit.id).toBe('home')
    fly(1000)
    expect(map.glow).toBeCloseTo(1, 2)
  })

  it('comes back to where it started when the map closes', () => {
    const { view, map, fly, open } = start()
    open()
    map.step(1)
    map.step(1)
    fly(3000)
    nextZoom(view, true)
    fly(FRAME)
    expect(map.chosen).toBe(HOME)
    fly(4000)
    expect(map.isShown).toBe(false)
    expect(map.glow).toBeCloseTo(1, 2)
  })

  it('populates every playable world with ambient rocks and ships on the map', () => {
    const view = createView(HOME, WIDTH, HEIGHT)
    const map = createMap(view)
    const lists = createLists()
    const totalRocks = () =>
      lists.map.rocks.reduce((sum, l) => sum + l.count, 0)
    const totalShips = () =>
      Object.values(lists.map.ships).reduce((sum, s) => sum + s.count, 0)

    // In normal play no ambient objects are added.
    emptyLists(lists)
    map.fill(lists)
    expect(totalRocks()).toBe(0)
    expect(totalShips()).toBe(0)

    // Open the map completely.
    for (let i = 0; i < 3; i++) nextZoom(view, true)
    for (let i = 0; i < 600; i++) {
      easeZoom(view, FRAME)
      map.move(FRAME, true)
    }
    expect(map.things).toBe(0)
    setClock(0)
    emptyLists(lists)
    map.fill(lists)
    const rocksAtStart = totalRocks()
    const shipsAtStart = totalShips()
    expect(rocksAtStart).toBeGreaterThanOrEqual(WORLD_ORDER.length * 6)
    expect(shipsAtStart).toBeGreaterThanOrEqual(WORLD_ORDER.length * 2)
    // Active world white lists remain untouched by map ambient objects.
    expect(lists.rocks.reduce((sum, l) => sum + l.count, 0)).toBe(0)
    expect(
      Object.values(lists.ships).reduce((sum, s) => sum + s.whole.count, 0)
    ).toBe(0)
    const firstRock = lists.map.rocks[0]?.matrices.slice(12, 15)

    // Ambient rocks and ships receive distinct per-planet RGB colors.
    const distinctColors = new Set<string>()
    for (const list of lists.map.things) {
      for (let i = 0; i < list.count; i++) {
        const [r = 0, g = 0, b = 0, a = 0] = list.colors.subarray(
          i * 4,
          i * 4 + 4
        )
        expect(a).toBe(1)
        expect(r).toBeGreaterThanOrEqual(0)
        expect(r).toBeLessThanOrEqual(1)
        expect(g).toBeGreaterThanOrEqual(0)
        expect(g).toBeLessThanOrEqual(1)
        expect(b).toBeGreaterThanOrEqual(0)
        expect(b).toBeLessThanOrEqual(1)
        distinctColors.add(`${r.toFixed(2)},${g.toFixed(2)},${b.toFixed(2)}`)
      }
    }
    expect(distinctColors.size).toBeGreaterThanOrEqual(WORLD_ORDER.length)

    // Advancing the solar system clock moves the ambient swarm.
    passTime(2000)
    emptyLists(lists)
    map.fill(lists)
    expect(totalRocks()).toBe(rocksAtStart)
    expect(totalShips()).toBe(shipsAtStart)
    const laterRock = lists.map.rocks[0]?.matrices.slice(12, 15)
    expect(laterRock).not.toEqual(firstRock)
    setClock(0)
  }, 30_000)

  it('highlights hexagonal cells on every playable world under both ambient rocks and ships without hitting the cap', () => {
    const view = createView(HOME, WIDTH, HEIGHT)
    const map = createMap(view)
    const lists = createLists()

    // In normal play no ambient map cells are added.
    emptyLists(lists)
    map.fill(lists)
    expect(lists.map.cells.count).toBe(0)

    // Open the map completely.
    for (let i = 0; i < 3; i++) nextZoom(view, true)
    for (let i = 0; i < 600; i++) {
      easeZoom(view, FRAME)
      map.move(FRAME, true)
    }
    setClock(0)
    emptyLists(lists)
    map.fill(lists)
    const firstCount = lists.map.cells.count
    // At least a few triangles per playable world (5 or 6 per cell).
    expect(firstCount).toBeGreaterThan(WORLD_ORDER.length * 5)
    expect(firstCount).toBeLessThan(lists.map.cells.matrices.length / 16)

    // Advance over a full trail lifetime so every world builds up rock + ship trails.
    for (let step = 0; step < 8; step++) {
      passTime(250)
      emptyLists(lists)
      map.fill(lists)
    }
    const fullCount = lists.map.cells.count
    const capacity = lists.map.cells.matrices.length / 16
    expect(fullCount).toBeGreaterThan(firstCount)
    expect(fullCount).toBeLessThan(capacity)

    // Check that lit cell triangles exist near every playable world (not just Home).
    const homePlace = placeOf('home')
    const homeTurn = turnOf('home')
    const countsByWorld = new Map<WorldId, number>(
      WORLD_ORDER.map((id) => [id, 0])
    )
    const worldCenters = WORLD_ORDER.map((id) => ({
      id,
      center: placeOf(id)
        .subtract(homePlace)
        .applyRotationQuaternion(inverse(homeTurn)),
      maxDist: radiusOf(id) * 1.5,
    }))
    for (let i = 0; i < fullCount; i++) {
      const alpha = lists.map.cells.colors[i * 4 + 3] ?? 0
      expect(alpha).toBeGreaterThan(0)
      expect(alpha).toBeLessThanOrEqual(1)
      const [x = 0, y = 0, z = 0] = lists.map.cells.matrices.subarray(
        i * 16 + 12,
        i * 16 + 15
      )
      for (const { id, center, maxDist } of worldCenters) {
        if (Math.hypot(x - center.x, y - center.y, z - center.z) <= maxDist) {
          countsByWorld.set(id, (countsByWorld.get(id) ?? 0) + 1)
          break
        }
      }
    }
    for (const id of WORLD_ORDER) {
      // Every world has at least 6 rocks + 2 ships => well over 30 lit cell triangles.
      expect(countsByWorld.get(id) ?? 0).toBeGreaterThanOrEqual(30)
    }
    setClock(0)
  }, 30_000)

  it('goes on without a jump when the game moves to the chosen world', () => {
    const { view, map, fly, open, onScreen, fill } = start()
    open()
    map.step(-1)
    fly(3000)
    const seen = () => {
      const { far } = fill()
      const turned = far.rust.matrices.slice(0, 16)
      return [onScreen(placeIn({ matrices: turned })), map.camera().distance]
    }
    const before = JSON.stringify(seen(), (_, n) =>
      typeof n === 'number' ? Math.round(n * 1000) : n
    )
    moveTo(view, map.chosen)
    const after = JSON.stringify(seen(), (_, n) =>
      typeof n === 'number' ? Math.round(n * 1000) : n
    )
    expect(after).toBe(before)
    expect(map.isOpen).toBe(false)
    fly(4000)
    expect(map.isShown).toBe(false)
    expect(map.camera().distance).toBe(view.distance)
    expect(map.chosen.id).toBe('haze')
  })
})
