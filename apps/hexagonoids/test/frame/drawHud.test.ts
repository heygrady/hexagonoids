import {
  createGame,
  HOME,
  killPlayer,
  Quaternion,
  startArena,
  Vector3,
} from '@heygrady/hexagonoids-engine'
import { describe, expect, it } from 'vite-plus/test'

import {
  CAMERA_RADIUS,
  DEFAULT_PLAYER_ID,
} from '../../src/components/hexagonoids/constants'
import { createHudDrawing } from '../../src/components/hexagonoids/frame/drawHud'
import { HALF_SCREEN, hudAt } from '../../src/components/hexagonoids/frame/hud'
import { createMap } from '../../src/components/hexagonoids/frame/map'
import { createView, tiltAt } from '../../src/components/hexagonoids/frame/view'
import { createLists } from '../../src/components/hexagonoids/render/instances'

const FRAME = 16

function start({ opponents = 10, glides = true, height = 720 } = {}) {
  const { state, rng } = createGame({ seed: 'hud' })
  startArena(state, DEFAULT_PLAYER_ID, opponents, rng)
  const hud = createHudDrawing()
  hud.notes.glides = glides
  const view = createView(HOME, (height * 16) / 9, height)

  /** The next picture: where its triangles are on the screen, and how strong they are. */
  const draw = (milliseconds = FRAME) => {
    state.now += milliseconds
    const { words } = createLists()
    const place = hudAt({ ...view, tilt: tiltAt(view) })
    hud.fill(words, state, view, milliseconds, createMap(view))
    const { x, y, z, w } = place.turned
    const back = new Quaternion(-x, -y, -z, w)
    return Array.from({ length: words.count }, (_, i) => {
      const [px = 0, py = 0, pz = 0] = words.matrices.subarray(i * 16 + 12)
      const from = new Vector3(px, py, pz)
        .applyRotationQuaternion(back)
        .subtract(place.middle)
      return {
        across: -from.x,
        upward: -from.z,
        opacity: words.colors[i * 4 + 3] ?? Number.NaN,
      }
    })
  }
  const loseGame = () => {
    const player = state.players.get(DEFAULT_PLAYER_ID)
    if (player === undefined) throw new Error('No player')
    player.lives = 0
    killPlayer(state, player.id)
  }
  return { state, hud, view, draw, loseGame }
}

type Picture = ReturnType<ReturnType<typeof start>['draw']>
const strongest = (picture: Picture) =>
  Math.max(0, ...picture.map(({ opacity }) => opacity))
/** What is in the corner at the bottom right. */
const inCorner = (picture: Picture) =>
  picture.filter(({ across, upward }) => across > 0.4 && upward < -0.4)

describe('the corner', () => {
  it.each([720, 1440, 211])(
    'has its lines at the bottom right, on %i pixels',
    (height) => {
      const { hud, draw } = start({ height })
      expect(inCorner(draw())).toEqual([])
      hud.notes.corner = ['12345 generations', 'AI average 12,350']
      const words = inCorner(draw())
      expect(words.length).toBeGreaterThan(200)
      const [right, top, bottom] = [
        Math.max(...words.map(({ across }) => across)),
        Math.max(...words.map(({ upward }) => upward)),
        Math.min(...words.map(({ upward }) => upward)),
      ]
      expect(right).toBeLessThan((HALF_SCREEN * 16) / 9)
      expect(bottom).toBeGreaterThan(-HALF_SCREEN)
      // Two lines of at least 7 pixels.
      const pixels = ((top - bottom) / 2 / HALF_SCREEN) * height
      expect(pixels).toBeGreaterThan(15)
    }
  )

  it('is there in Watch mode too, which has no player score and shows the opponent board', () => {
    const { state, hud, draw } = start({ opponents: 0 })
    state.mode = 'overseer'
    expect(draw()).toEqual([])
    hud.notes.corner = ['7 generations']
    const picture = draw()
    expect(picture.length).toBeGreaterThan(0)
    expect(inCorner(picture)).toHaveLength(picture.length)
  })
})

describe('in front of the result of the game', () => {
  it('fades away as a whole, and nothing of it is left', () => {
    const { hud, draw, loseGame } = start()
    hud.notes.corner = ['7 generations']
    loseGame()
    hud.notes.isAway = true
    const strengths = Array.from({ length: 45 }, () => strongest(draw()))
    expect(strengths[0]).toBeGreaterThan(0.9)
    expect(strengths).toEqual(strengths.toSorted((a, b) => b - a))
    expect(new Set(strengths).size).toBeGreaterThan(20)
    expect(draw()).toEqual([])

    // It is all there at once for the next game.
    hud.notes.isAway = false
    hud.clear()
    expect(strongest(draw())).toBe(1)
  })

  it('is gone at once for people who want less motion', () => {
    const { hud, draw, loseGame } = start({ glides: false })
    loseGame()
    expect(strongest(draw())).toBe(1)
    hud.notes.isAway = true
    expect(draw()).toEqual([])
  })
})

it('stays at its place on the screen when the camera goes away or leans', () => {
  const { hud, view, draw } = start()
  hud.notes.corner = ['7 generations']
  const normal = draw(0)
  expect(normal.length).toBeGreaterThan(300)
  for (const distance of [9.5, 13, CAMERA_RADIUS]) {
    view.distance = distance
    if (distance === CAMERA_RADIUS)
      view.lean = { ...view.lean, across: 0.4, upward: 0.2 }
    for (const [i, { across, upward }] of draw(0).entries()) {
      expect(across).toBeCloseTo(normal[i]?.across ?? Number.NaN, 5)
      expect(upward).toBeCloseTo(normal[i]?.upward ?? Number.NaN, 5)
    }
  }
})

it('has room for the largest hud that there can be', () => {
  const { state, hud, draw, loseGame } = start()
  hud.notes.corner = ['88888 generations', 'AI average 88,888']
  hud.notes.news = '8888 new generations, AI average 88,888 to 88,888'
  for (const player of state.players.values()) player.score = 888_888
  loseGame()
  // The lives of the player do not go away here, so that all of it is there at once.
  const player = state.players.get(DEFAULT_PLAYER_ID)
  if (player !== undefined) player.lives = 3
  draw(3000)
  const { words } = createLists()
  const { length } = draw(1000)
  expect(length).toBeGreaterThan(1500)
  expect(length).toBeLessThan(words.matrices.length / 16 / 1.2)
  const opacities = draw(0).map(({ opacity }) => opacity)
  expect(Math.max(...opacities)).toBe(1)
  expect(Math.min(...opacities)).toBeGreaterThanOrEqual(0.4)
})
