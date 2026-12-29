import { isDeepStrictEqual } from 'node:util'

import {
  ARENA_ENTRY_PERIOD,
  ARENA_RETURN_PERIOD,
  HOME,
  Quaternion,
  createOpponentPilots,
  createRulePilot,
  pointAround,
  ROCK_LARGE_SIZE,
  ROCK_SMALL_SIZE,
  type SpatialPoint,
  unitPointToQuaternion,
  Vector3,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import { WasmSimulation } from '@heygrady/hexagonoids-environment'
import { describe, expect, it } from 'vite-plus/test'

import {
  CELL_VISITED_DURATION,
  DEFAULT_PLAYER_ID,
  MAX_SPEED,
  RADIUS,
  ROCK_LARGE_SCALE,
  ROCK_SMALL_SCALE,
  SHIP_REGENERATION_GRACE_PERIOD,
  SHIP_SCALE,
  TAIL_BLINK_DURATION,
} from '../../src/components/hexagonoids/constants'
import { cellAt } from '../../src/components/hexagonoids/frame/cells'
import { createFrame } from '../../src/components/hexagonoids/frame/frame'
import { NO_LEAN } from '../../src/components/hexagonoids/frame/lean'
import {
  lookAt,
  pointUnderCamera,
} from '../../src/components/hexagonoids/frame/view'
import { easeZoom, nextZoom } from '../../src/components/hexagonoids/frame/zoom'
import {
  createLists,
  type Instances,
  type Lists,
} from '../../src/components/hexagonoids/render/instances'
import { cellMatrices } from '../../src/components/hexagonoids/render/shapes'
import {
  FLAME,
  SHIP_SHAPES,
  type ShipLook,
} from '../../src/components/hexagonoids/ship/shipShapes'
import {
  clockNow,
  setClock,
} from '../../src/components/hexagonoids/worlds/solarSystem'
import { isInPicture } from '../helpers/onScreen'

const FRAME = 1000 / 60
const NO_KEYS = { left: false, right: false, thrust: false, fire: false }

/** A game with a frame round it, as the site has it. */
const start = (
  opponents = 0,
  mode: 'arena' | 'overseer' = 'arena',
  world = HOME
) => {
  const sim = WasmSimulation.create({
    seed: 'frame',
    world,
    personId: DEFAULT_PLAYER_ID,
  })
  const { state, rng } = sim
  if (mode === 'overseer') {
    sim.handle.startOverseer(0, opponents)
    sim.syncState()
  } else {
    sim.startArena(opponents)
  }
  const pilots = createOpponentPilots(() => createRulePilot(rng))
  const frame = createFrame(sim, 1280, 720, (id) => Number(id) % 4)
  frame.startGame()
  const lists = createLists()
  // The first picture still goes by the camera of the title, and the second by what the first one showed.
  for (let i = 0; i < 3; i++) frame.fill(lists)

  const player = () => {
    const found = state.players.get(DEFAULT_PLAYER_ID)
    if (found === undefined) throw new Error('No player')
    return found
  }
  const ship = () => {
    const found = state.ships.get(player().shipId ?? '')
    if (found === undefined) throw new Error('No ship')
    return found
  }
  const tick = (
    inputs: Parameters<WasmSimulation['tick']>[0],
    milliseconds: number,
    hooks?: Parameters<WasmSimulation['tick']>[2]
  ) => sim.tick(inputs, milliseconds, hooks)
  return {
    sim,
    state,
    rng,
    frame,
    lists,
    player,
    ship,
    tick,
    draw: () => frame.fill(lists),
    /** The engine's tick, and then a picture. */
    next: (keys = NO_KEYS, milliseconds = FRAME) => {
      easeZoom(frame.view, milliseconds)
      const inputs = { ...pilots(state), [DEFAULT_PLAYER_ID]: keys }
      sim.tick(inputs, milliseconds, frame.hooks)
      frame.fill(lists)
    },
  }
}

const allLists = ({ white, cells, words, markers }: Lists): Instances[] => [
  ...white,
  cells,
  words,
  markers,
]

/** What the lists hold, to compare one picture with another. */
const pictureOf = (lists: Lists) =>
  allLists(lists).map(({ matrices, count }) => [
    ...matrices.subarray(0, count * 16),
  ])

/** Someone who turns, thrusts and fires. */
const keysAt = (picture: number) => {
  const turn = Math.floor(picture / 40) % 4
  return {
    left: turn === 1,
    right: turn === 3,
    thrust: picture % 90 < 60,
    fire: true,
  }
}

/** Plays, and notes the most that each list ever held, and what is wrong with the numbers. */
const play = (game: ReturnType<typeof start>, seconds: number) => {
  const { lists, next } = game
  const most = new Map<string, number>()
  const faults = new Set<string>()
  const check = (name: string, { matrices, count }: Instances) => {
    most.set(name, Math.max(most.get(name) ?? 0, count))
    if (count * 16 >= matrices.length) faults.add(`${name} is full`)
    const used = matrices.subarray(0, count * 16)
    if (!used.every(Number.isFinite)) faults.add(`${name} has unsound numbers`)
    for (let i = 0; i < used.length; i += 16) {
      const height = Math.hypot(...used.subarray(i + 12, i + 15))
      // The words hang in front of the camera, and not over the ground.
      const share = height / game.state.world.radius
      if (name !== 'words' && (share < 0.975 || share > 1.02)) {
        faults.add(`${name} is ${height} from the middle of the globe`)
      }
    }
  }
  for (let picture = 0; picture < seconds * 60; picture++) {
    next(keysAt(picture))
    for (const list of lists.white) check(list.name, list)
    check('cells', lists.cells)
    check('words', lists.words)
    check('markers', lists.markers)
    const { colors, count } = lists.cells
    for (let i = 0; i < count; i++) {
      const opacity = colors[i * 4 + 3] ?? Number.NaN
      if (!(opacity > 0 && opacity <= 1)) faults.add(`a cell has ${opacity}`)
    }
  }
  return { most, faults: [...faults] }
}

it('fills every list in 20 seconds of play', () => {
  const game = start()
  game.frame.mark([cellMatrices(cellAt(game.ship(), 3), RADIUS + 0.06)])
  const first = play(game, 10)
  // A rock that comes out of nowhere, so that the ship surely breaks.
  game.sim.setPlayerLives(DEFAULT_PLAYER_ID, 3)
  game.sim.handle.clearPlayerRegen(0)
  const s = game.ship()
  game.sim.handle.spawnRockAt(s.x, s.y, s.z, 0, 0, 0, ROCK_LARGE_SIZE)
  game.sim.syncState()
  const second = play(game, 10)

  expect([...first.faults, ...second.faults]).toEqual([])
  const opponents = Object.keys(SHIP_SHAPES).filter((look) => look !== 'player')
  const unused = [...second.most.keys()].filter(
    (name) =>
      Math.max(first.most.get(name) ?? 0, second.most.get(name) ?? 0) === 0
  )
  // There were no opponents.
  expect(
    unused.filter((name) => !opponents.some((look) => name.startsWith(look)))
  ).toEqual([])
})

it('has room for an arena with 10 opponents', () => {
  const game = start(10)
  game.sim.setPlayerLives(DEFAULT_PLAYER_ID, 10_000)
  const { most, faults } = play(game, 60)
  const missing = () =>
    Object.entries(SHIP_SHAPES)
      .flatMap(([look, { pieces }]) => [
        look,
        ...[...pieces.keys()].map((i) => `${look}-${i}`),
      ])
      .filter((name) => (most.get(name) ?? 0) === 0)
  // Go on until every kind of ship has broken where the camera sees it.
  for (let i = 0; i < 24 && missing().length > 0; i++) {
    const more = play(game, 10)
    faults.push(...more.faults)
    for (const [name, count] of more.most) {
      most.set(name, Math.max(most.get(name) ?? 0, count))
    }
  }
  expect(faults).toEqual([])
  expect(missing()).toEqual([])
  expect(most.get('bullet')).toBeGreaterThanOrEqual(25)
  // On a busy computer this takes longer than a test may by default.
}, 30_000)

it.each(['ultima', 'halo', 'magnus'] as const)(
  'has room for an arena with the most rocks on %s',
  (id) => {
    const game = start(10, 'arena', worldOf(id))
    game.sim.handle.setGlobeRocks(144)
    game.sim.setPlayerLives(DEFAULT_PLAYER_ID, 10_000)
    game.sim.syncState()
    game.player().startedAt = null
    const near = play(game, 5)
    nextZoom(game.frame.view)
    nextZoom(game.frame.view)
    const { most, faults } = play(game, 10)
    expect([...near.faults, ...faults]).toEqual([])
    expect(most.get('cells')).toBeGreaterThan(150)
  },
  30_000
)

it('goes to another world when a game starts there', () => {
  const game = start()
  const { sim, frame, lists, state, ship, draw } = game
  const { ground } = frame.picture
  expect(ground.radius).toBe(RADIUS)
  state.world = worldOf('pale')
  sim.startArena(0)
  frame.startGame()
  draw()
  draw()
  expect(frame.picture.ground.radius).toBe(state.world.radius)
  expect(frame.picture.ground.light).not.toEqual(ground.light)
  expect(
    Vector3.Dot(
      pointUnderCamera(frame.view),
      new Vector3(ship().x, ship().y, ship().z)
    )
  ).toBeGreaterThan(0.999)
  const { matrices } = lists.ships.player.whole
  expect(Math.hypot(...matrices.subarray(12, 15))).toBeCloseTo(
    state.world.radius,
    5
  )
  // It is the same ground until the next world.
  const same = frame.picture.ground
  frame.startGame()
  expect(frame.picture.ground).toBe(same)
})

it('has room for an overseer with 60 pilots, and the whole globe in view', () => {
  const game = start(60, 'overseer')
  game.sim.handle.setGlobeRocks(80)
  game.sim.syncState()
  // Without the score, which hangs in front of the camera.
  game.player().startedAt = null
  nextZoom(game.frame.view)
  nextZoom(game.frame.view)
  const { most, faults } = play(game, 15)
  expect(faults).toEqual([])
  expect(most.get('bullet')).toBeGreaterThan(20)
  const others = Object.keys(SHIP_SHAPES).filter((look) => look !== 'player')
  const seen = others.reduce((sum, look) => sum + (most.get(look) ?? 0), 0)
  expect(seen).toBeGreaterThan(15)
  // Nothing hit the overseer.
  expect(game.player().alive).toBe(true)
  expect(game.player().lives).toBe(3)
  // On a busy computer this takes longer than a test may by default.
}, 30_000)

it.each([
  ['normal', 0],
  ['further', 1],
  ['globe', 2],
])(
  'shows an overseer as large a share of the ships as of the globe: %s',
  (_, steps) => {
    const { sim, state, frame, tick } = start(30, 'overseer')
    for (let i = 0; i < steps; i++) nextZoom(frame.view)
    easeZoom(frame.view, 60_000)

    const isSeen = (point: SpatialPoint) => isInPicture(frame.view, point)
    const globe = Array.from({ length: 5000 }, (_, i) => {
      const y = 1 - (2 * i + 1) / 5000
      const [angle, flat] = [i * 2.4, Math.sqrt(1 - y * y)]
      return { x: flat * Math.cos(angle), y, z: flat * Math.sin(angle) }
    })
    const share = globe.filter(isSeen).length / globe.length

    const ships: SpatialPoint[] = []
    for (let i = 0; i < 30; i++) {
      for (const { id, opponent } of state.players.values()) {
        if (opponent) sim.killPlayer(id)
      }
      tick({}, ARENA_RETURN_PERIOD, frame.hooks)
      // The first is the overseer's own.
      ships.push(...[...state.ships.values()].slice(1))
    }
    expect(ships).toHaveLength(900)
    const seen = ships.filter(isSeen).length / ships.length
    expect(seen / share).toBeGreaterThan(0.75)
    expect(seen / share).toBeLessThan(1.25)
  }
)

describe('things that come in and go', () => {
  /** How large each thing in some lists is, as a share of its full size. */
  const sizesOf = (lists: Instances[], full: number) =>
    lists.flatMap(({ matrices, count }) =>
      Array.from({ length: count }, (_, i) => {
        const [x = 0, y = 0, z = 0] = matrices.subarray(i * 16)
        return Math.hypot(x, y, z) / full
      })
    )
  /** An empty world, with a place in it that is in view. */
  const startEmpty = () => {
    const game = start(1, 'overseer')
    const { sim, frame, lists, draw, ship } = game
    sim.handle.clearRocks()
    sim.syncState()
    frame.startGame()
    return {
      ...game,
      place: pointAround(ship(), 1, 0.1),
      /** The sizes of all rocks in the picture, after so many milliseconds. */
      rocksAfter: (milliseconds: number) => {
        game.state.now += milliseconds
        draw()
        return sizesOf(lists.rocks, ROCK_LARGE_SCALE)
      },
    }
  }

  it('shows the new ship of a pilot grow, and then blink', () => {
    const { sim, state, lists, ship, next, draw } = startEmpty()
    sim.handle.setRockSupply(false)
    next(NO_KEYS, ARENA_ENTRY_PERIOD)
    const pilot = state.players.get('opponent-1')
    const other = state.ships.get(pilot?.shipId ?? '')
    if (pilot === undefined || other === undefined) throw new Error('No pilot')
    const to = pointAround(ship(), 1, 0.1)
    const orientation = unitPointToQuaternion(to.x, to.y, to.z)
    Object.assign(other, to, { orientation })
    const cameAt = state.now
    pilot.regeneratedAt = cameAt
    draw()

    const others = Object.entries(lists.ships)
      .filter(([look]) => look !== 'player')
      .map(([, { whole }]) => whole)
    const sizes = [0, 50, 100, 200, 390, 410, 610, 810, 2010].map((after) => {
      state.now = cameAt + after
      draw()
      return sizesOf(others, SHIP_SCALE)[0]
    })
    expect(sizes[0]).toBe(0)
    const growing = sizes.slice(0, 5).map((size) => size ?? 0)
    expect(growing).toEqual(growing.toSorted((a, b) => a - b))
    expect(new Set(growing).size).toBe(5)
    // Lit, dark, lit, and then there for good.
    expect(sizes[5]).toBeCloseTo(1)
    expect(sizes[6]).toBeUndefined()
    expect(sizes[7]).toBeCloseTo(1)
    expect(sizes[8]).toBeCloseTo(1)
  })

  it('shows a rock grow that comes in, and shrink when the engine takes it away', () => {
    const { sim, state, place, rocksAfter } = startEmpty()
    expect(rocksAfter(FRAME)).toEqual([])
    const rockId = String(
      sim.handle.spawnRockAt(
        place.x,
        place.y,
        place.z,
        0,
        0,
        0,
        ROCK_LARGE_SIZE
      )
    )
    sim.syncState()
    expect(rocksAfter(0)).toEqual([0])
    const [half = 0] = rocksAfter(100)
    expect(half).toBeGreaterThan(0.3)
    expect(half).toBeLessThan(0.9)
    expect(rocksAfter(400)[0]).toBeCloseTo(1)

    state.rocks.delete(rockId)
    expect(rocksAfter(0)[0]).toBeCloseTo(1)
    const [left = 0] = rocksAfter(100)
    expect(left).toBeGreaterThan(0.1)
    expect(left).toBeLessThan(0.7)
    expect(rocksAfter(400)).toEqual([])
  })

  it('has the rocks of a new game, and the pieces of one that was hit, there at once', () => {
    const { sim, frame, place, rocksAfter } = startEmpty()
    const rockId = String(
      sim.handle.spawnRockAt(
        place.x,
        place.y,
        place.z,
        0,
        0,
        0,
        ROCK_LARGE_SIZE
      )
    )
    sim.syncState()
    frame.startGame()
    expect(rocksAfter(0)[0]).toBeCloseTo(1)

    const bullet = { id: 'bullet-1', type: 'bullet' } as const
    const hit = { id: rockId, type: 'rock' } as const
    frame.hooks.onCollision(bullet, hit, 'bullet-rock')
    sim.handle.clearRocks()
    sim.handle.spawnRockAt(place.x, place.y, place.z, 0, 0, 0, ROCK_SMALL_SIZE)
    sim.syncState()
    const [piece, ...others] = rocksAfter(FRAME)
    expect(piece).toBeCloseTo(ROCK_SMALL_SCALE / ROCK_LARGE_SCALE)
    expect(others).toEqual([])
  })
})

it('plays the same game from every distance', () => {
  /** Everything about a game after each second, and how much the camera saw of it. */
  const record = (steps: number) => {
    const { sim, state, frame, lists, player, next } = start(10)
    sim.setPlayerLives(DEFAULT_PLAYER_ID, 1000)
    for (let i = 0; i < steps; i++) nextZoom(frame.view)
    let drawn = 0
    const seconds = Array.from({ length: 30 }, () => {
      for (let i = 0; i < 60; i++) {
        next(keysAt(state.now / FRAME))
        drawn += lists.rocks.reduce((sum, { count }) => sum + count, 0)
      }
      const camera = pointUnderCamera(frame.view)
      return structuredClone({ state, camera })
    })
    expect(player().lives).toBeLessThan(1000)
    expect(player().score).toBeGreaterThan(0)
    return { seconds, drawn }
  }
  const [normal, further, globe] = [record(0), record(1), record(2)]
  // Zoomed-out views both bypass off-screen spawning, so their game states match exactly.
  const differs = globe.seconds.findIndex(
    (second, i) => !isDeepStrictEqual(second, further.seconds[i])
  )
  expect(differs).toBe(-1)
  // How many more there are depends on where the rocks of this game are.
  expect(further.drawn).toBeGreaterThan(normal.drawn)
  expect(globe.drawn).toBeGreaterThan(further.drawn)
}, 30_000)

it('only excludes the screen for spawning on Home-or-larger at normal zoom', () => {
  const home = start(0, 'arena', HOME)
  const underHome = pointUnderCamera(home.frame.view)
  expect(home.frame.hooks.isRockOnScreen(underHome)).toBe(true)
  nextZoom(home.frame.view)
  expect(home.frame.hooks.isRockOnScreen(underHome)).toBe(false)

  for (const id of ['ultima', 'pale'] as const) {
    const small = start(0, 'arena', worldOf(id))
    const underSmall = pointUnderCamera(small.frame.view)
    expect(small.frame.hooks.isRockOnScreen(underSmall)).toBe(false)
  }
})

describe('a camera that leans', () => {
  const ways = [
    ['up', 0, 1],
    ['down', 0, -1],
    ['right', 1, 0],
    ['left', -1, 0],
  ] as const

  it.each(ways)('shows what a fast ship flies into: %s', (_name, x, y) => {
    const { sim, frame, player, ship, next } = start()
    const { view } = frame
    const to = new Vector3(-x, 0, -y).applyRotationQuaternion(view.rotation)
    const s = ship()
    const target = pointUnderCamera(view).addInPlace(to)
    const tangent = target.subtract(new Vector3(s.x, s.y, s.z))
    const fwd = Vector3.Forward().applyRotationQuaternion(s.orientation)
    const right = Vector3.Right().applyRotationQuaternion(s.orientation)
    const yaw = Math.atan2(
      Vector3.Dot(tangent, right),
      Vector3.Dot(tangent, fwd)
    )
    sim.handle.setShipYaw(Number(s.id), yaw)
    sim.syncState()
    for (let i = 0; i < 300; i++) {
      sim.handle.clearRocks()
      next({ ...NO_KEYS, thrust: true })
    }
    expect(player().alive).toBe(true)

    const { angularVelocity } = ship()
    const speed = angularVelocity.length()
    expect(speed).toBeGreaterThan(MAX_SPEED * 0.99)
    const axis = angularVelocity.normalizeToNew()
    /** Where the ship is after some seconds. */
    const after = (seconds: number) =>
      new Vector3(ship().x, ship().y, ship().z).applyRotationQuaternion(
        Quaternion.RotationAxis(axis, speed * seconds)
      )
    expect(isInPicture(view, after(0))).toBe(true)
    expect(isInPicture(view, after(0.65))).toBe(true)
    expect(isInPicture({ ...view, lean: NO_LEAN }, after(0.6))).toBe(false)
  })

  it('brings no rock in where it can be seen', () => {
    const { sim, frame, state, next } = start()
    let known = new Map<string, Vector3>()
    let [entries, unseen, leant] = [0, 0, 0]
    for (let picture = 0; picture < 90 * 60; picture++) {
      sim.setPlayerLives(DEFAULT_PLAYER_ID, 3)
      next(keysAt(picture))
      const now = new Map(
        [...state.rocks.values()].map(({ id, x, y, z }) => [
          id,
          new Vector3(x, y, z),
        ])
      )
      for (const [id, place] of now) {
        const before = known.get(id)
        const isPiece = state.rocks.get(id)?.size !== ROCK_LARGE_SIZE
        const isNew = before === undefined && !isPiece
        // A rock that comes back jumps to its new place.
        const jumps = (before?.subtract(place).length() ?? 0) > 0.05
        if (!isNew && !jumps) continue
        entries++
        if (!isInPicture(frame.view, place)) unseen++
        if (isInPicture({ ...frame.view, lean: NO_LEAN }, place)) leant++
      }
      known = now
    }
    expect(entries).toBeGreaterThan(30)
    expect(unseen).toBe(entries)
    expect(leant).toBeLessThan(entries)
  }, 30_000)
})

it('goes by the picture before at the start of a game', () => {
  const sim = WasmSimulation.create({
    seed: 'first',
    personId: DEFAULT_PLAYER_ID,
  })
  const frame = createFrame(sim, 1280, 720)
  const lists = createLists()
  frame.fill(lists)
  const title = frame.picture.spot
  sim.startArena(0)
  frame.startGame()
  frame.fill(lists)
  expect(frame.picture.spot).toBe(title)
  frame.fill(lists)
  expect(frame.picture.spot).not.toBe(title)
})

it('gives the same picture again while the game is paused', () => {
  const game = start(10)
  play(game, 12)
  const { frame, lists, draw } = game
  const [picture, spot] = [pictureOf(lists), frame.picture.spot]
  const camera = pointUnderCamera(frame.view)
  // The camera and what is off screen follow the last picture, so the first one after a stop can still differ.
  draw()
  const paused = pictureOf(lists)
  expect(paused.map((list) => list.length > 0)).toEqual(
    picture.map((list) => list.length > 0)
  )
  for (let i = 0; i < 30; i++) draw()
  expect(pictureOf(lists)).toEqual(paused)
  expect(pointUnderCamera(frame.view)).toEqual(camera)
  expect(frame.picture.spot).toBe(spot)
})

describe('the camera', () => {
  it('starts right above the ship', () => {
    const { frame, ship } = start()
    const { x, y, z } = pointUnderCamera(frame.view)
    expect(Math.hypot(x - ship().x, y - ship().y, z - ship().z)).toBeLessThan(
      2e-4
    )
  })

  /** Move the ship, as if it had flown there. */
  const fly = (ship: ReturnType<typeof start>['ship'], distance: number) => {
    const to = pointAround(ship(), 1, distance)
    Object.assign(ship(), to, {
      orientation: unitPointToQuaternion(to.x, to.y, to.z),
    })
  }

  it('follows where the ship was in the last picture', () => {
    const { frame, ship, state, draw } = start()
    const before = pointUnderCamera(frame.view)
    fly(ship, 0.25)
    state.now += FRAME
    draw()
    const oneLater = pointUnderCamera(frame.view)
    expect(oneLater.subtract(before).length()).toBeLessThan(1e-3)
    state.now += FRAME
    draw()
    expect(
      pointUnderCamera(frame.view).subtract(before).length()
    ).toBeGreaterThan(2e-3)
  })

  it('stays where it is when a new ship comes in under it', () => {
    const { sim, frame, player, ship, next, draw } = start()
    next()
    lookAt(frame.view, { x: 0, y: 0.6, z: 0.8 })
    draw()
    const s = ship()
    sim.handle.spawnRockAt(s.x, s.y, s.z, 0, 0, 0, ROCK_LARGE_SIZE)
    sim.syncState()
    const lost = player().shipId
    // The ship is safe until the engine has let it come out of the grace period.
    for (let i = 0; i < 600 && player().shipId === lost; i++) next()
    expect(player().shipId).toBe(null)

    const before = pointUnderCamera(frame.view)
    for (let i = 0; i < 600 && player().shipId === null; i++) next()
    expect(player().shipId).not.toBe(null)
    const { x, y, z } = ship()
    expect(Math.hypot(x - before.x, y - before.y, z - before.z)).toBeLessThan(
      0.01
    )
    expect(pointUnderCamera(frame.view).subtract(before).length()).toBeLessThan(
      0.01
    )
  })
})

it('gives the light the colour of the latitude', () => {
  const { frame, state, ship, draw } = start()
  const lightAt = (y: number) => {
    const point = { x: Math.sqrt(1 - y * y), y, z: 0 }
    Object.assign(ship(), point, {
      orientation: unitPointToQuaternion(point.x, y, 0),
    })
    frame.startGame()
    draw()
    state.now += FRAME
    draw()
    return frame.picture.spot
  }
  const [north, middle, south] = [lightAt(0.99), lightAt(0), lightAt(-0.99)]
  expect(north.color[1]).toBeGreaterThan(0.9)
  expect(south.color[0]).toBeGreaterThan(0.9)
  expect(middle.intensity).toBeGreaterThan(3.5)
  expect(Math.max(north.intensity, south.intensity)).toBeLessThan(0.5)
})

it('lights the cells under what it draws, and no others', () => {
  const { sim, frame, lists, state, ship, draw } = start()
  // Without the rocks, and when their cells have faded.
  sim.handle.clearRocks()
  sim.syncState()
  state.now += CELL_VISITED_DURATION
  draw()
  draw()
  expect([5, 6]).toContain(lists.cells.count)
  const { x, y, z } = ship()
  const farSide = { x: -x, y: -y, z: -z }
  sim.handle.spawnRockAt(
    farSide.x,
    farSide.y,
    farSide.z,
    0,
    0,
    0,
    ROCK_LARGE_SIZE
  )
  sim.syncState()
  // A new thing lights one cell, wherever it is. Wait until that has faded.
  draw()
  state.now += CELL_VISITED_DURATION
  draw()
  // Go there. The rock was not in the last picture, so its cell is still dark.
  lookAt(frame.view, farSide)
  draw()
  draw()
  expect(lists.cells.count).toBe(0)
  draw()
  expect([5, 6]).toContain(lists.cells.count)
})

it.each([0, 1, 2, 3])(
  'checks a crash with the heading that the ship has now, for rock shape %i',
  (rockShape) => {
    const sim = WasmSimulation.create({
      seed: 'outline',
      personId: DEFAULT_PLAYER_ID,
    })
    const { state } = sim
    const frame = createFrame(sim, 1280, 720, () => rockShape)
    const q = unitPointToQuaternion(1, 0, 0)
    const shipId = String(
      sim.handle.spawnShipAt(0, 1, 0, 0, q.x, q.y, q.z, q.w, 0, 0, 0)
    )
    sim.syncState()
    const ship = state.ships.get(shipId)
    if (ship === undefined) throw new Error('No ship')
    // A small rock where the nose is when the ship does not turn. The nose reaches past the deepest dent of
    // every rock, and no other part of the ship can touch it.
    const ahead = Vector3.Forward().applyRotationQuaternion(ship.orientation)
    const nose = new Vector3(ship.x, ship.y, ship.z)
      .addInPlace(ahead.scale(0.125 / RADIUS))
      .normalize()
    const rockId = String(
      sim.handle.spawnRockAt(nose.x, nose.y, nose.z, 0, 0, 0, ROCK_SMALL_SIZE)
    )
    sim.syncState()

    const answers = [0, 90, 180, 270].map((degrees) => {
      ship.yaw = (degrees * Math.PI) / 180
      return frame.hooks.verifyCollision(
        { id: shipId, type: 'ship' },
        { id: rockId, type: 'rock' },
        'ship-rock'
      )
    })
    expect(answers).toEqual([true, false, false, false])
  }
)

describe('a ship', () => {
  it('blinks for a while after it comes back', () => {
    const { lists, player, state, draw } = start()
    player().regeneratedAt = state.now
    const isShown = (share: number) => {
      const was = state.now
      state.now += SHIP_REGENERATION_GRACE_PERIOD * share
      draw()
      state.now = was
      return lists.ships.player.whole.count > 0
    }
    expect([0, 0.05, 0.15, 0.25, 0.35, 1.05].map(isShown)).toEqual([
      true,
      true,
      false,
      true,
      false,
      true,
    ])
  })

  it.each(Object.keys(SHIP_SHAPES) as ShipLook[])(
    'has its flame at the stern: %s',
    (look) => {
      const { outline, flameShift } = SHIP_SHAPES[look]
      const front = Math.max(...FLAME.outline.map(([x]) => x)) + flameShift
      const stern = Math.min(...outline.map(([x]) => x))
      const nose = Math.max(...outline.map(([x]) => x))
      expect(front).toBeGreaterThanOrEqual(stern)
      expect(front).toBeLessThan(stern + (nose - stern) / 4)
    }
  )

  it('draws the flame there, and turns it with the ship', () => {
    // Ten opponents fly all the looks.
    const { sim, lists, state, next } = start(10)
    sim.setPlayerLives(DEFAULT_PLAYER_ID, 1000)
    let flames = 0
    for (let i = 0; i < 1200; i++) {
      next({ ...NO_KEYS, thrust: true })
      const all = Object.entries(lists.ships).flatMap(([look, { whole }]) =>
        Array.from({ length: whole.count }, (_, k) => ({
          shift: SHIP_SHAPES[look as ShipLook].flameShift,
          m: whole.matrices.subarray(k * 16, k * 16 + 16),
        }))
      )
      for (let k = 0; k < lists.flames.count; k++) {
        const flame = lists.flames.matrices.subarray(k * 16, k * 16 + 16)
        flames++
        const gaps = all.map(({ shift, m }) =>
          Math.max(
            ...[0, 1, 2].map((axis) => {
              const ahead = (m[axis] ?? 0) * shift
              const [own, ship] = [flame[12 + axis] ?? 0, m[12 + axis] ?? 0]
              return Math.abs(own - ship - ahead)
            }),
            // Turned the same way.
            ...[0, 1, 2].map((axis) =>
              Math.abs((flame[axis] ?? 0) - (m[axis] ?? 0))
            )
          )
        )
        expect(Math.min(...gaps)).toBeLessThan(SHIP_SCALE / 100)
      }
    }
    expect(state.ships.size).toBeGreaterThan(5)
    expect(flames).toBeGreaterThan(100)
  })

  it('blinks its flame', () => {
    const { lists, player, state, draw } = start()
    player().thrustPressedAt = state.now
    const flamesAt = (share: number) => {
      const was = state.now
      state.now += TAIL_BLINK_DURATION * share
      draw()
      state.now = was
      return lists.flames.count
    }
    expect([0, 0.4, 0.6, 1.1, 1.6].map(flamesAt)).toEqual([1, 1, 0, 1, 0])
  })
})

it('moves the moons with the time of the game, and never at a stroke', () => {
  const { state, frame, lists, next, draw } = start()
  setClock(100_000)
  for (let i = 0; i < 60; i++) next()
  expect(clockNow()).toBeCloseTo(101_000)
  // In a pause, and when no elapsedMs is supplied.
  for (let i = 0; i < 60; i++) draw()
  expect(clockNow()).toBeCloseTo(101_000)
  // On the map, real elapsedMs keeps the solar system orbiting and spinning even while engine.state.now is frozen.
  for (let i = 0; i < 3; i++) nextZoom(frame.view, true)
  const frozenNow = state.now
  for (let i = 0; i < 60; i++) frame.fill(lists, FRAME)
  expect(state.now).toBe(frozenNow)
  expect(clockNow()).toBeCloseTo(102_000)
  // The next game has a clock of its own, and so has the world that an overseer comes back to.
  for (const now of [0, 600_000, 20_000]) {
    state.now = now
    frame.startGame()
    draw()
  }
  expect(clockNow()).toBeGreaterThan(101_999)
  expect(clockNow()).toBeLessThan(102_050)
  setClock(0)
})

it('forgets the last game when a new one starts', () => {
  const picks: string[] = []
  const sim = WasmSimulation.create({
    seed: 'ids',
    personId: DEFAULT_PLAYER_ID,
  })
  sim.startArena(0)
  sim.handle.clearRocks()
  sim.syncState()
  const frame = createFrame(sim, 1280, 720, (id) => picks.push(id) % 4)
  const [ship] = sim.state.ships.values()
  if (ship === undefined) throw new Error('No ship')
  const rockId = String(
    sim.handle.spawnRockAt(ship.x, ship.y, ship.z, 0, 0, 0, ROCK_LARGE_SIZE)
  )
  sim.syncState()
  frame.startGame()
  const lists = createLists()
  frame.fill(lists)
  frame.fill(lists)
  expect(picks).toEqual([rockId])
  // Observe mode counts its ids from 1 again.
  frame.startGame()
  frame.fill(lists)
  expect(picks).toEqual([rockId, rockId])
})
