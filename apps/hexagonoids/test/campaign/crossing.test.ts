import {
  createGame,
  Quaternion,
  startArena,
  startWithCountdown,
  Vector3,
  type WorldId,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import { expect, it } from 'vite-plus/test'

import { createCrossing } from '../../src/components/hexagonoids/campaign/crossing'
import { DEFAULT_PLAYER_ID } from '../../src/components/hexagonoids/constants'
import { createFrame } from '../../src/components/hexagonoids/frame/frame'
import { easeZoom } from '../../src/components/hexagonoids/frame/zoom'
import { FIELD_OF_VIEW } from '../../src/components/hexagonoids/render/camera'
import { createLists } from '../../src/components/hexagonoids/render/instances'
import {
  ALL_BODIES,
  type BodyId,
  clockNow,
  setClock,
} from '../../src/components/hexagonoids/worlds/solarSystem'

const FRAME = 16

function start() {
  const frame = createFrame(createGame({ seed: 'crossing' }), 1280, 720)
  const crossing = createCrossing(frame)
  /** Go on for so long. Returns the world as soon as the camera is above it. */
  const wait = (milliseconds: number) => {
    for (let time = 0; time < milliseconds; time += FRAME) {
      const there = crossing.move(FRAME)
      if (there !== undefined) return there
    }
    return undefined
  }
  return { ...frame, map: frame.map, crossing, wait }
}

it('leaves the old world first, and names the next one only then', () => {
  const { crossing, map, wait } = start()
  crossing.begin('ultima', 'World 3 of 10')
  expect(map.isOpen).toBe(true)
  wait(1000)
  expect(map).toMatchObject({ note: '', chosen: worldOf('home') })
  wait(500)
  expect(map).toMatchObject({
    note: 'World 3 of 10',
    chosen: worldOf('ultima'),
  })
  expect(crossing.isOn).toBe(true)
})

it('arrives once, after a few seconds', () => {
  const { crossing, wait } = start()
  crossing.begin('pale', '')
  expect(wait(3000)).toBeUndefined()
  expect(wait(1000)?.id).toBe('pale')
  expect(crossing.isOn).toBe(false)
  expect(wait(5000)).toBeUndefined()
})

it('goes nowhere when the player leaves on the way', () => {
  const { crossing, map, wait } = start()
  crossing.begin('pale', 'World 1 of 10')
  wait(2000)
  crossing.stop()
  expect(map.note).toBe('')
  expect(wait(5000)).toBeUndefined()
})

it.each([
  ['home', 'brim'],
  ['brim', 'amber'],
  ['amber', 'magnus'],
] as const)(
  'flies from %s to %s, and nothing jumps while the moons move',
  (from, to) => {
    const game = createGame({ seed: 'moons', world: worldOf(from) })
    const { state, rng, tick } = game
    const frame = createFrame(game, 1280, 720)
    const { map, view } = frame
    const crossing = createCrossing(frame)
    const lists = createLists()
    const play = (world: WorldId) => {
      state.world = worldOf(world)
      startArena(state, DEFAULT_PLAYER_ID, 2, rng)
      startWithCountdown(state, DEFAULT_PLAYER_ID)
      frame.startGame()
      view.zoom = 'normal'
    }
    /** In the order of a page. */
    const next = () => {
      easeZoom(view, FRAME)
      map.move(FRAME, true)
      if (map.chosen.id === state.world.id) tick({}, FRAME, frame.hooks)
      const there = crossing.isOn ? crossing.move(FRAME) : undefined
      if (there !== undefined) play(there.id)
      frame.fill(lists)
    }
    /** Where the bodies are on the screen: 1 is the upper edge. */
    const onScreen = () => {
      const { rotation, distance, focus, tilt } = frame.picture.camera
      const { x, y, z, w } = rotation.multiply(tilt ?? Quaternion.Identity())
      const back = new Quaternion(-x, -y, -z, w)
      const eye = new Vector3(0, distance, 0)
        .applyRotationQuaternion(rotation)
        .addInPlace(Object.assign(Vector3.Zero(), focus))
      const places = new Map<BodyId, Vector3>()
      const { id } = map.lit
      places.set(
        id,
        Object.assign(Vector3.Zero(), frame.picture.stand?.place ?? {})
      )
      for (const id of ALL_BODIES) {
        const { count, matrices } = lists.map.far[id]
        const [x = 0, y = 0, z = 0] = matrices.subarray(12, 15)
        if (count > 0) places.set(id, new Vector3(x, y, z))
      }
      const seen = new Map<BodyId, [number, number]>()
      for (const [id, place] of places) {
        const { x, y, z } = place.subtract(eye).applyRotationQuaternion(back)
        const half = -y * Math.tan(FIELD_OF_VIEW / 2)
        if (y < 0 && Math.max(Math.abs(x), Math.abs(z)) < half * 1.2) {
          seen.set(id, [x / half, z / half])
        }
      }
      return seen
    }

    setClock(250_000)
    play(from)
    for (let i = 0; i < 120; i++) next()
    const began = clockNow()
    crossing.begin(to, '')
    let last = onScreen()
    let steps = new Map<BodyId, [number, number]>()
    let fastest = 0
    const jumps: string[] = []
    const pictures = 6000 / FRAME
    for (let i = 0; i < pictures; i++) {
      const before = clockNow()
      next()
      expect(clockNow() - before).toBeLessThanOrEqual(FRAME + 0.001)
      const now = onScreen()
      const nextSteps = new Map<BodyId, [number, number]>()
      for (const [id, [x, y]] of now) {
        const [a, b] = last.get(id) ?? [NaN, NaN]
        nextSteps.set(id, [x - a, y - b])
        const [stepX, stepY] = steps.get(id) ?? [NaN, NaN]
        const speed = Math.max(
          Math.hypot(stepX, stepY),
          Math.hypot(x - a, y - b)
        )
        if (Number.isNaN(speed)) continue
        fastest = Math.max(fastest, speed)
        // A step may be a little longer or shorter than the one before it, and more so when it goes fast.
        const change = Math.hypot(x - a - stepX, y - b - stepY)
        if (change > 0.025 + speed / 2) jumps.push(`${id}, picture ${i}`)
      }
      last = now
      steps = nextSteps
    }
    expect(state.world.id).toBe(to)
    expect(map.isShown).toBe(false)
    // On the way it stands still for about two seconds.
    expect(clockNow() - began).toBeLessThan(pictures * FRAME - 2000)
    expect(clockNow() - began).toBeGreaterThan(2000)
    expect(fastest).toBeGreaterThan(0.1)
    expect(jumps).toEqual([])
    setClock(0)
  }
)
