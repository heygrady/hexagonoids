/**
 * EXPERIMENT, to be removed. One frame of the game, as one list of steps in the order they happen:
 * step the engine, find the camera, then write everything into the renderer's arrays.
 *
 * `createFrame` knows nothing about the renderer library, so tests can run it without a GPU.
 */

import {
  createGame,
  type EngineHooks,
  type PlayerInputState,
  type RockState,
  restartGame,
} from '@heygrady/hexagonoids-engine'
import { cellToLatLng, latLngToCell } from 'h3-js'

import {
  BULLET_SCALE,
  CAMERA_HEIGHT,
  DEFAULT_PLAYER_ID,
  EXPLOSION_LARGE_LIFETIME,
  EXPLOSION_LARGE_SPEED,
  EXPLOSION_MEDIUM_LIFETIME,
  EXPLOSION_MEDIUM_SPEED,
  EXPLOSION_SMALL_LIFETIME,
  EXPLOSION_SMALL_SPEED,
  MAX_DELTA,
  PLAYER_STARTING_LIVES,
  RADIUS,
  ROCK_LARGE_SCALE,
  ROCK_LARGE_SIZE,
  ROCK_MEDIUM_SCALE,
  ROCK_MEDIUM_SIZE,
  ROCK_SMALL_SCALE,
  SHIP_REGENERATION_GRACE_PERIOD,
  SHIP_SCALE,
  TAIL_BLINK_DURATION,
} from '../../components/hexagonoids/constants'
import { createCells, visit, writeCells } from './cells'
import { outlinesTouch } from './collision'
import { addExplosion, addSparks, createEffects, moveEffects } from './effects'
import { addInstance } from './instances'
import { Vector3 } from './maths'
import { ROCK_1, ROCK_2, ROCK_3, ROCK_4 } from './outlines'
import type { LatitudeColor, Renderer } from './renderer'
import { DIGITS } from './shapes'
import {
  createView,
  follow,
  lookAt,
  NUDGE,
  type View,
  visibleTest,
} from './view'

const PLAYER = DEFAULT_PLAYER_ID
const ROCK_OUTLINES = [ROCK_1, ROCK_2, ROCK_3, ROCK_4]
const ROCK_LISTS = ['rock0', 'rock1', 'rock2', 'rock3'] as const
const SEGMENT_LISTS = ['segment0', 'segment1', 'segment2'] as const

const HUD_HEIGHT = RADIUS + CAMERA_HEIGHT - 1.5
const LIFE_SCALE = SHIP_SCALE * 0.5
const LIFE_WIDTH = 64 * LIFE_SCALE

export interface FrameOptions {
  /** The shape of a new rock, 0 to 3. */
  pickRockShape?: () => { shape: number; release: () => void }
}

export interface GameFrame {
  view: View
  state: ReturnType<typeof createGame>['state']
  latitude: LatitudeColor
  restart(): void
  step(inputs: PlayerInputState, milliseconds: number): void
  write(renderer: Pick<Renderer, 'lists' | 'digits' | 'cells'>): void
  rockShapes: ReadonlyMap<string, { shape: number }>
}

function rockScale(rock: RockState): number {
  if (rock.size === ROCK_LARGE_SIZE) return ROCK_LARGE_SCALE
  return rock.size === ROCK_MEDIUM_SIZE ? ROCK_MEDIUM_SCALE : ROCK_SMALL_SCALE
}

export function createFrame(
  width: number,
  height: number,
  options: FrameOptions = {}
): GameFrame {
  const game = createGame({ mode: 'single' })
  const { state } = game
  const view = createView(width, height)
  const cells = createCells()
  const effects = createEffects()
  const rockShapes = new Map<string, { shape: number; release: () => void }>()
  const latitude: LatitudeColor = {
    color: [0.5, 0.5, 1],
    intensity: 3.7,
    version: 0,
  }
  // Today's camera follows where the ship was one frame ago, and takes a new ship to be at the top of
  // the globe for one frame. That puts it about 7 pixels off the ship when a game starts. This does
  // the same, so that the two pictures can be compared.
  let lastShip = { id: '', x: 0, y: 1, z: 0 }
  let lightCell = ''
  let isVisible = visibleTest(view)
  let lastNow = 0
  // Things that were off screen at the end of the last frame.
  let hidden = new Set<string>()

  const pickRockShape =
    options.pickRockShape ??
    (() => ({ shape: Math.floor(Math.random() * 4), release: () => {} }))

  const hooks: EngineHooks = {
    getRegenerationPosition() {
      return Vector3.Up().applyRotationQuaternion(view.rotation).normalize()
    },
    verifyCollision(a, b, type) {
      if (type !== 'ship-rock') return true
      const ship = state.ships.get(a.id)
      const rock = state.rocks.get(b.id)
      const shape = rockShapes.get(b.id)?.shape
      if (ship === undefined || rock === undefined || shape === undefined) {
        return true
      }
      const outline = ROCK_OUTLINES[shape] ?? ROCK_1
      return outlinesTouch(ship, rock, outline, rockScale(rock))
    },
    onCollision(a, b, type) {
      if (type === 'bullet-rock') {
        const rock = state.rocks.get(b.id)
        if (rock === undefined) return
        const [speed, lifetime] =
          rock.size === ROCK_LARGE_SIZE
            ? [EXPLOSION_LARGE_SPEED, EXPLOSION_LARGE_LIFETIME]
            : rock.size === ROCK_MEDIUM_SIZE
              ? [EXPLOSION_MEDIUM_SPEED, EXPLOSION_MEDIUM_LIFETIME]
              : [EXPLOSION_SMALL_SPEED, EXPLOSION_SMALL_LIFETIME]
        addSparks(effects, rock.orientation, speed, lifetime, state.now)
      } else if (type === 'ship-rock') {
        const ship = state.ships.get(a.id)
        if (ship === undefined) return
        addExplosion(effects, ship.orientation, ship.yaw, state.now)
      }
    },
  }

  function chooseRockShapes() {
    for (const [id, picked] of rockShapes) {
      if (state.rocks.has(id)) continue
      picked.release()
      rockShapes.delete(id)
    }
    for (const id of state.rocks.keys()) {
      if (!rockShapes.has(id)) rockShapes.set(id, pickRockShape())
    }
  }

  function lightCells() {
    if (state.now < lastNow) cells.visitedAt.clear()
    lastNow = state.now
    const visitAll = (
      kind: string,
      things: Iterable<{ id: string; x: number; y: number; z: number }>
    ) => {
      for (const thing of things) {
        if (hidden.has(`${kind}${thing.id}`)) continue
        visit(cells, thing, state.now)
      }
    }
    visitAll(
      'ship',
      [...state.ships.values()].filter((ship) => ship.alive)
    )
    visitAll('rock', state.rocks.values())
    visitAll('bullet', state.bullets.values())
  }

  function colorByLatitude() {
    const up = Vector3.Up().applyRotationQuaternion(view.rotation)
    const cell = latLngToCell(
      Math.asin(up.y / up.length()) * (180 / Math.PI),
      Math.atan2(up.z, up.x) * (180 / Math.PI),
      2
    )
    if (cell === lightCell) return
    lightCell = cell
    // 1 at the north pole is teal, and 0 at the south pole is magenta.
    const north = (cellToLatLng(cell)[0] + 90) / 180
    latitude.color = [1 - north, north, 1]
    latitude.intensity = 3.7 * (1 - Math.abs((north - 0.5) * 2))
    latitude.version++
  }

  return {
    view,
    state,
    latitude,
    rockShapes,
    restart() {
      game.mutate((s) => {
        restartGame(s, PLAYER, game.rng)
      })
      chooseRockShapes()
      const ship = state.ships.get(state.players.get(PLAYER)?.shipId ?? '')
      if (ship !== undefined) lookAt(view, ship.x, ship.y, ship.z)
    },
    step(inputs, milliseconds) {
      game.tick({ [PLAYER]: inputs }, Math.min(milliseconds, MAX_DELTA), hooks)
      chooseRockShapes()
      lightCells()
      // Before the camera moves, as today: the light changes colour one frame after the camera gets
      // there.
      colorByLatitude()
      const ship = state.ships.get(state.players.get(PLAYER)?.shipId ?? '')
      if (ship !== undefined) {
        const seen = lastShip.id === ship.id ? lastShip : { x: 0, y: 1, z: 0 }
        follow(view, seen, milliseconds)
        lastShip = { id: ship.id, x: ship.x, y: ship.y, z: ship.z }
      }
      isVisible = visibleTest(view)
      moveEffects(effects, state.now, milliseconds)
    },
    write({ lists, digits, cells: cellList }) {
      for (const list of Object.values(lists)) list.count = 0
      for (const list of digits) list.count = 0
      const { now } = state
      const nextHidden = new Set<string>()
      const onScreen = (
        key: string,
        thing: { x: number; y: number; z: number }
      ) => {
        const visible = isVisible(thing.x, thing.y, thing.z)
        if (!visible) nextHidden.add(key)
        return visible
      }

      for (const ship of state.ships.values()) {
        if (!onScreen(`ship${ship.id}`, ship)) continue
        const player = state.players.get(ship.playerId)
        if (player?.regeneratedAt != null) {
          const age = now - player.regeneratedAt
          const period = SHIP_REGENERATION_GRACE_PERIOD / 5
          const off = (age % period) * 2 >= period
          if (age < SHIP_REGENERATION_GRACE_PERIOD && off) continue
        }
        const q = ship.orientation
        const yaw = ship.yaw - Math.PI / 2
        addInstance(lists.ship, q, 0, RADIUS, 0, yaw, SHIP_SCALE)
        if (player?.thrustPressedAt == null) continue
        const thrust = (now - player.thrustPressedAt) % TAIL_BLINK_DURATION
        if (thrust * 2 < TAIL_BLINK_DURATION) {
          addInstance(lists.tail, q, 0, RADIUS, 0, yaw, SHIP_SCALE)
        }
      }
      for (const rock of state.rocks.values()) {
        if (!onScreen(`rock${rock.id}`, rock)) continue
        const shape = ROCK_LISTS[rockShapes.get(rock.id)?.shape ?? 0]
        if (shape === undefined) continue
        const q = rock.orientation
        addInstance(lists[shape], q, 0, RADIUS, 0, Math.PI, rockScale(rock))
      }
      for (const bullet of state.bullets.values()) {
        if (!onScreen(`bullet${bullet.id}`, bullet)) continue
        const q = bullet.orientation
        addInstance(lists.bullet, q, 0, RADIUS, 0, 0, BULLET_SCALE)
      }
      hidden = nextHidden

      for (const spark of effects.sparks) {
        addInstance(lists.bullet, spark.rotation, 0, RADIUS, 0, 0, BULLET_SCALE)
      }
      for (const { shape, rotation, yaw } of effects.segments) {
        const list = lists[SEGMENT_LISTS[shape]]
        addInstance(list, rotation, 0, RADIUS, 0, yaw - Math.PI / 2, SHIP_SCALE)
      }

      const player = state.players.get(PLAYER)
      if (player?.startedAt != null) {
        const q = view.rotation
        let x = 1.03
        for (const digit of String(player.score)) {
          const i = Number(digit)
          const [list, glyph] = [digits[i], DIGITS[i]]
          if (list === undefined || glyph === undefined) continue
          addInstance(list, q, x, HUD_HEIGHT, NUDGE - 0.45, 0, 0.1)
          x -= glyph.advance * 0.1
        }
        const lives = Math.min(player.lives, PLAYER_STARTING_LIVES)
        for (let i = 0; i < lives; i++) {
          const left = 1.05 - (LIFE_WIDTH / 2 + LIFE_WIDTH * i + 0.02 * i)
          const turn = Math.PI / 2
          const down = NUDGE - 0.35
          addInstance(lists.ship, q, left, HUD_HEIGHT, down, turn, LIFE_SCALE)
        }
      }
      cellList.count = writeCells(
        cells,
        now,
        cellList.matrices,
        cellList.colors
      )
    },
  }
}
