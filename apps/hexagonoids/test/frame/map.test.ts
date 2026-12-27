import {
  EARTH,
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
  moveTo,
  tiltAt,
} from '../../src/components/hexagonoids/frame/view'
import { easeZoom, nextZoom } from '../../src/components/hexagonoids/frame/zoom'
import {
  FIELD_OF_VIEW,
  MAP_BRIGHTNESS,
  mapDistance,
} from '../../src/components/hexagonoids/render/camera'
import {
  createLists,
  emptyLists,
} from '../../src/components/hexagonoids/render/instances'
import {
  placeOf,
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
function start(world: World = EARTH) {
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
  it('is the camera of the game, and adds nothing', () => {
    const { view, map, fly, fill } = start()
    fly(500)
    const { rotation, distance } = view
    expect(map.camera()).toEqual({ rotation, distance, tilt: tiltAt(view) })
    expect(map.camera().rotation).toBe(rotation)
    expect(map.overGlobe()).toEqual({ rotation, distance })
    expect(map.stand()).toBeUndefined()
    expect(map).toMatchObject({ things: 1, glow: 1, isShown: false })
    expect(map.lit).toBe(EARTH)
    const { far, ...others } = fill()
    for (const { count } of [...Object.values(far), ...Object.values(others)]) {
      expect(count).toBe(0)
    }
  })

  it('has no other world to go to', () => {
    const { map } = start()
    map.step(1)
    expect(map.chosen).toBe(EARTH)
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
    expect(map.camera().distance).toBeCloseTo(mapDistance(EARTH), 1)
    nextZoom(view, true)
    expect(map.isOpen).toBe(false)
    watch(3000)
    expect(map.isShown).toBe(false)
    expect(map.camera().distance).toBe(view.distance)
    // It goes about 80 units each way.
    expect(Math.max(...steps)).toBeLessThan(3)
  })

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
    expect(map.camera().distance).toBeCloseTo(mapDistance(EARTH), 2)
    map.step(1)
    fly(FRAME, false)
    expect(map.lit).toEqual(worldOf('moon'))
    expect(map.camera().distance).toBeCloseTo(mapDistance(worldOf('moon')), 2)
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
    expect(visit(1).at(-1)).toBe('pluto')
    const back: WorldId[] = visit(-1)
    expect(back.slice(0, -1)).toEqual(WORLD_ORDER.toReversed().slice(1))
    expect(back.at(-1)).toBe('mercury')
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
      // Below the world, with room for one more line under it.
      expect(letter.y).toBeLessThan(y - 0.05)
      expect(letter.y).toBeGreaterThan(-0.8)
    }

    // One sees where to go next, at least a part of it.
    const at = WORLD_ORDER.indexOf(id)
    for (const next of [WORLD_ORDER[at - 1], WORLD_ORDER[at + 1]]) {
      if (next === undefined) continue
      const there = placeOf(next)
        .subtract(placeOf('earth'))
        .applyRotationQuaternion(inverse(turnOf('earth')))
      const { isBefore, ...spot } = onScreen(there)
      expect(isBefore).toBe(true)
      expect(Math.abs(spot.x)).toBeLessThan(1.15)
      expect(Math.abs(spot.y)).toBeLessThan(1.15)
    }
    expect(far[id].count).toBe(0)
    const others = WORLD_ORDER.filter((other) => far[other].count === 1)
    expect(others).toHaveLength(WORLD_ORDER.length - 1)
  })

  it('gives the lamps to another world when the cells of this one are dark', () => {
    const { map, fly, open, fill } = start()
    open()
    fly(3000)
    map.step(1)
    fly(50)
    expect(map.chosen.id).toBe('moon')
    expect(map.lit.id).toBe('earth')
    expect(map.glow).toBeGreaterThan(0.01)
    expect(fill().far.moon.count).toBe(1)
    fly(1000)
    expect(map.lit.id).toBe('moon')
    expect(map.glow).toBeLessThan(0.01)
    expect(map.stand()?.brightness).toBeCloseTo(MAP_BRIGHTNESS, 2)

    map.step(-1)
    fly(FRAME)
    // The lamps are back before the cells light up.
    fly(200)
    expect(map.lit.id).toBe('earth')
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
    expect(map.chosen).toBe(EARTH)
    fly(4000)
    expect(map.isShown).toBe(false)
    expect(map.glow).toBeCloseTo(1, 2)
  })

  it('goes on without a jump when the game moves to the chosen world', () => {
    const { view, map, fly, open, onScreen, fill } = start()
    open()
    map.step(-1)
    fly(3000)
    const seen = () => {
      const { far } = fill()
      const turned = far.mars.matrices.slice(0, 16)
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
    expect(map.chosen.id).toBe('venus')
  })
})
