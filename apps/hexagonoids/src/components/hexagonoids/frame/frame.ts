/**
 * One picture of the game, worked out from the state of the engine. It fills the renderer's lists and moves
 * the camera, and it knows neither the renderer nor the page. So tests can run it without a graphics card.
 *
 * It does not move the game on. Everything here runs on the game's clock, so while the game is paused the
 * same picture comes out again.
 */

import {
  BULLET_RADIUS,
  type EngineHooks,
  type GameState,
  ROCK_LARGE_RADIUS,
  ROCK_LARGE_SIZE,
  ROCK_MEDIUM_RADIUS,
  ROCK_MEDIUM_SIZE,
  ROCK_SMALL_RADIUS,
  ROCK_SMALL_SIZE,
  SHIP_RADIUS,
  type ShipState,
  type SpatialPoint,
  type World,
} from '@heygrady/hexagonoids-engine'

import { easeCubicInOut } from 'd3-ease'

import { roundStage } from '../arena/roundFlow'
import { createWatch } from '../arena/watchPilots'
import {
  BULLET_SCALE,
  DEFAULT_PLAYER_ID,
  EXPLOSION_LARGE_LIFETIME,
  EXPLOSION_LARGE_SPEED,
  EXPLOSION_MEDIUM_LIFETIME,
  EXPLOSION_MEDIUM_SPEED,
  EXPLOSION_SMALL_LIFETIME,
  EXPLOSION_SMALL_SPEED,
  ROCK_LARGE_SCALE,
  ROCK_MEDIUM_SCALE,
  ROCK_SMALL_SCALE,
  SHIP_REGENERATION_GRACE_PERIOD,
  SHIP_SCALE,
  TAIL_BLINK_DURATION,
} from '../constants'
import {
  addInstance,
  addTriangles,
  emptyLists,
  type Lists,
} from '../render/instances'
import type { Ground, SpotColor } from '../render/renderer'
import { ROCK_SHAPES } from '../rock/rockShapes'
import { lookOf } from '../ship/lookOf'
import { SHIP_SHAPES, type ShipLook } from '../ship/shipShapes'
import { WORLD_LIGHTS } from '../worlds/worldLights'
import { createRockArrivals, grownAfter } from './arrivals'
import { createCells } from './cells'
import { isHit, isTouching, type Placed, placeShip } from './crashCheck'
import { createDebris } from './debris'
import { createHudDrawing, type HudNotes } from './drawHud'
import { colorOfLatitude, createLight } from './light'
import {
  createDrawnTest,
  createHorizonFade,
  createView,
  follow,
  leanAhead,
  lookAt,
  moveTo,
  pointUnderCamera,
  type View,
  wouldSeeRock,
} from './view'
import { comeBack, pullBack } from './zoom'

/** How large a rock is drawn, and the sparks that it leaves. */
const ROCK_LOOKS = {
  [ROCK_LARGE_SIZE]: {
    radius: ROCK_LARGE_RADIUS,
    scale: ROCK_LARGE_SCALE,
    speed: EXPLOSION_LARGE_SPEED,
    lifetime: EXPLOSION_LARGE_LIFETIME,
  },
  [ROCK_MEDIUM_SIZE]: {
    radius: ROCK_MEDIUM_RADIUS,
    scale: ROCK_MEDIUM_SCALE,
    speed: EXPLOSION_MEDIUM_SPEED,
    lifetime: EXPLOSION_MEDIUM_LIFETIME,
  },
  [ROCK_SMALL_SIZE]: {
    radius: ROCK_SMALL_RADIUS,
    scale: ROCK_SMALL_SCALE,
    speed: EXPLOSION_SMALL_SPEED,
    lifetime: EXPLOSION_SMALL_LIFETIME,
  },
}

/** A rock looks the same from all sides, so any turn would do. This one is what the shapes were drawn for. */
const ROCK_YAW = Math.PI

/** When the camera leaves for another ship, it takes this many milliseconds to get up to speed. */
const SET_OFF_MS = 1200

type FrameHooks = Required<
  Pick<
    EngineHooks,
    | 'getRegenerationPosition'
    | 'isRockOnScreen'
    | 'onCollision'
    | 'verifyCollision'
  >
>

export interface GameFrame {
  readonly view: View
  /** The globe under the game. Another object only when it changes. */
  readonly ground: Ground
  /** The colour of the light over the camera. Another object only when it changes. */
  readonly spot: SpotColor
  /** What the page knows about the hud. Change it here. */
  readonly hud: HudNotes
  /** What the engine asks and says in the middle of a tick. Give them to it. */
  readonly hooks: FrameHooks
  /**
   * Tell the frame that a new game has started, with everything from the last one gone. It puts the camera right
   * above the player's ship, also when the game is on another world. It forgets what it knew, because observe mode uses the ids again.
   */
  startGame(): void
  /** Mark cells in red until the next call, for spawn debug. See `spawnMarkers`. */
  mark(cells: Float32Array[]): void
  /** Work out the next picture. Call it once for each, after the engine's tick. */
  fill(lists: Lists): void
}

/** Things that blink are there for the first half of each period. */
const isLit = (elapsed: number, period: number) =>
  (elapsed % period) * 2 < period

/** Keep only what is still in the game. */
function forgetLost(known: Map<string, unknown>, all: Map<string, unknown>) {
  for (const id of known.keys()) {
    if (!all.has(id)) known.delete(id)
  }
}

/** What is made for one world, and made again for another. */
function createScenery(world: World) {
  const light = WORLD_LIGHTS[world.id]
  return {
    ground: { radius: world.radius, light },
    cells: createCells(world),
    debris: createDebris(world),
    lightOver: createLight(light),
  }
}

export function createFrame(
  engine: { readonly state: GameState },
  width: number,
  height: number,
  /** The shape of a rock that is seen for the first time, as an index into `ROCK_SHAPES`. */
  pickRockShape: (rockId: string) => number = () =>
    Math.floor(Math.random() * ROCK_SHAPES.length)
): GameFrame {
  const { world } = engine.state
  const view = createView(world, width, height)
  let scenery = createScenery(world)
  let spot = colorOfLatitude(scenery.ground.light, 0)
  let marked: Float32Array[] = []
  let lastNow: number | undefined

  // Kept for as long as the thing is in the game.
  const rockShapes = new Map<string, number>()
  const looks = new Map<string, ShipLook>()
  const rockShape = (id: string): number => {
    const known = rockShapes.get(id)
    if (known !== undefined) return known
    const shape = pickRockShape(id)
    rockShapes.set(id, shape)
    return shape
  }
  const lookOfShip = ({ id, playerId }: ShipState): ShipLook => {
    const known = looks.get(id)
    if (known !== undefined) return known
    const look = lookOf(engine.state.players.get(playerId))
    looks.set(id, look)
    return look
  }

  const arrivals = createRockArrivals()
  const hud = createHudDrawing()

  // Where things were in the last picture, and what it left out because it was too far from the screen.
  //
  // The last picture decides a lot about the next one: which way the camera goes, the colour of the light, and
  // what leaves the picture. At the start of a game it is still the picture of the title, and it moves the camera
  // by one step, about 7 pixels. Keep all that: the game then looks as it did with Babylon.js, picture by
  // picture, and the two can be compared.
  let shown = new Map<string, SpatialPoint>()
  let hidden = new Set<string>()
  let lastRotation = view.rotation

  const watch = createWatch()
  /** The ship that the camera left another one for, and when. */
  let nextShip: string | undefined
  let setOffAt = 0

  const ownShip = (): ShipState | undefined => {
    const { players, ships } = engine.state
    return ships.get(players.get(DEFAULT_PLAYER_ID)?.shipId ?? '')
  }

  /** Without anybody to watch after a round, the camera pulls back from the wreck, and the rocks drift on. */
  const lookFromAfar = () => {
    const { state } = engine
    const stage = roundStage(state)
    const isAfter = stage === 'board' || stage === 'globe'
    const isAlone = state.players.size === 1
    if (isAfter && isAlone && hud.notes.glides) pullBack(view)
    else comeBack(view)
  }

  /** Follow the player's ship, or whom the player watches between two rounds of the arena. */
  const followShip = (seen: View, milliseconds: number) => {
    const { state } = engine
    const watched = watch(state)
    const ship = ownShip() ?? watched
    if (ship !== undefined) {
      const isAnother = watched !== undefined || state.nextRoundAt !== null
      if (isAnother && nextShip !== ship.id) {
        nextShip = ship.id
        setOffAt = state.now
      }
      const since = nextShip === ship.id ? state.now - setOffAt : SET_OFF_MS
      const speed = easeCubicInOut(Math.min(1, since / SET_OFF_MS))
      follow(view, seen, shown.get(ship.id) ?? ship, milliseconds * speed)
    }
    leanAhead(view, ship, milliseconds)
  }

  /** Where a ship or a rock is now, for the crash check. The next picture then goes by that place, too. */
  const place = (id: string): Placed | undefined => {
    const { rocks, ships } = engine.state
    shown.delete(id)
    const ship = ships.get(id)
    if (ship !== undefined) return placeShip(ship, lookOfShip(ship))
    const rock = rocks.get(id)
    if (rock === undefined) return undefined
    const outline = ROCK_SHAPES[rockShape(id)]?.outline ?? []
    const { scale } = ROCK_LOOKS[rock.size]
    return { outline, scale, orientation: rock.orientation, yaw: ROCK_YAW }
  }

  const hooks: FrameHooks = {
    // A new ship starts where the player looks. Opponents come in from further away.
    getRegenerationPosition: (playerId) =>
      playerId === DEFAULT_PLAYER_ID ? pointUnderCamera(view) : undefined,
    isRockOnScreen: (point) => wouldSeeRock(view, point),
    verifyCollision(a, b, type) {
      if (type === 'bullet-rock') return true
      const target = place(b.id)
      if (target === undefined) return true
      if (type === 'bullet-ship') {
        const bullet = engine.state.bullets.get(a.id)
        return bullet === undefined || isHit(target, bullet, view.world.radius)
      }
      const ship = place(a.id)
      return ship === undefined || isTouching(ship, target, view.world.radius)
    },
    onCollision(a, b, type) {
      const { now, rocks, ships } = engine.state
      // In every pair with a rock, the rock is the second.
      arrivals.hit(b.id)
      if (type === 'bullet-rock') {
        const rock = rocks.get(b.id)
        if (rock === undefined) return
        const { speed, lifetime } = ROCK_LOOKS[rock.size]
        scenery.debris.addSparks(rock.orientation, speed, lifetime, now)
        return
      }
      for (const { id } of [a, b]) {
        const ship = ships.get(id)
        if (ship === undefined) continue
        scenery.debris.addWreck(
          ship.orientation,
          ship.yaw,
          lookOfShip(ship),
          now
        )
      }
    },
  }

  const lightCells = () => {
    const { bullets, now, rocks, ships } = engine.state
    for (const things of [ships, rocks, bullets]) {
      for (const thing of things.values()) {
        if (!hidden.has(thing.id)) scenery.cells.visit(thing, now)
      }
    }
  }

  const addShips = ({ ships: lists, flames }: Lists, drawn: ShipState[]) => {
    const { now, players } = engine.state
    const { radius } = view.world
    for (const ship of drawn) {
      const player = players.get(ship.playerId)
      const sinceNew = now - (player?.regeneratedAt ?? Number.NEGATIVE_INFINITY)
      const isNew = sinceNew < SHIP_REGENERATION_GRACE_PERIOD
      // Other ships can come in where one sees it. They grow, and then they blink.
      const size = player?.opponent === true ? grownAfter(sinceNew) : 1
      const isBlinking = isNew && size === 1
      if (isBlinking && !isLit(sinceNew, SHIP_REGENERATION_GRACE_PERIOD / 5)) {
        continue
      }
      const scale = SHIP_SCALE * size
      const look = lookOfShip(ship)
      const q = ship.orientation
      // Shapes point along x, and a ship with yaw 0 points along z.
      const yaw = ship.yaw - Math.PI / 2
      addInstance(lists[look].whole, q, 0, radius, 0, yaw, scale)

      const thrustSince = player?.thrustPressedAt
      if (thrustSince == null) continue
      if (!isLit(now - thrustSince, TAIL_BLINK_DURATION)) continue
      const forward = SHIP_SHAPES[look].flameShift * scale
      const [x, z] = [
        forward * Math.sin(ship.yaw),
        forward * Math.cos(ship.yaw),
      ]
      addInstance(flames, q, x, radius, z, yaw, scale)
    }
  }

  return {
    view,
    get ground() {
      return scenery.ground
    },
    get spot() {
      return spot
    },
    hud: hud.notes,
    hooks,
    startGame() {
      for (const each of [rockShapes, looks, shown, hidden, arrivals, hud]) {
        each.clear()
      }
      nextShip = undefined
      const { world } = engine.state
      if (world !== view.world) {
        moveTo(view, world)
        scenery = createScenery(world)
      }
      const ship = ownShip()
      if (ship !== undefined) lookAt(view, ship)
    },
    mark(triangles) {
      marked = triangles
    },
    fill(lists) {
      const { bullets, now, ships } = engine.state
      const before = lastNow ?? now
      // Observe mode starts each game with a clock of its own, and the overseer's world goes on where it stood still.
      if (now < before) {
        scenery.cells.clear()
        scenery.debris.resetClock(before, now)
      }
      const milliseconds = Math.max(0, now - before)
      lastNow = now
      arrivals.look(engine.state.rocks, now)
      const rocks = new Map([...engine.state.rocks, ...arrivals.leaving])
      forgetLost(rockShapes, rocks)
      forgetLost(looks, ships)

      const seen = { ...view, rotation: lastRotation }
      lightCells()
      spot = scenery.lightOver(seen)
      const isDrawn = createDrawnTest(seen)
      followShip(seen, milliseconds)
      lookFromAfar()
      lastRotation = view.rotation

      const nextShown = new Map<string, SpatialPoint>()
      const nextHidden = new Set<string>()
      const drawn = <Thing extends SpatialPoint & { id: string }>(
        things: Map<string, Thing>,
        radiusOf: (thing: Thing) => number
      ): Thing[] => {
        const list: Thing[] = []
        for (const thing of things.values()) {
          const { id, x, y, z } = thing
          if (isDrawn(shown.get(id) ?? thing, radiusOf(thing))) {
            list.push(thing)
            nextShown.set(id, { x, y, z })
          } else nextHidden.add(id)
        }
        return list
      }

      const drawnShips = drawn(ships, () => SHIP_RADIUS)
      const drawnRocks = drawn(rocks, ({ size }) => ROCK_LOOKS[size].radius)
      const drawnBullets = drawn(bullets, () => BULLET_RADIUS)
      shown = nextShown
      hidden = nextHidden

      const { radius } = view.world
      emptyLists(lists)
      addShips(lists, drawnShips)
      for (const { id, orientation, size } of drawnRocks) {
        const list = lists.rocks[rockShape(id)]
        if (list === undefined) continue
        const scale = ROCK_LOOKS[size].scale * arrivals.sizeOf(id, now)
        addInstance(list, orientation, 0, radius, 0, ROCK_YAW, scale)
      }
      for (const { orientation } of drawnBullets) {
        addInstance(lists.bullets, orientation, 0, radius, 0, 0, BULLET_SCALE)
      }
      scenery.debris.fill(lists, now)

      hud.fill(lists.words, engine.state, view, milliseconds)
      scenery.cells.fill(lists.cells, now, isDrawn, createHorizonFade(view))
      for (const triangles of marked) addTriangles(lists.markers, triangles)
    },
  }
}
