import {
  closenessOn,
  type EngineHooks,
  type GameState,
  MAX_SPEED,
  perWorld,
  type SpatialPoint,
} from '@heygrady/hexagonoids-engine'
import {
  type FieldsOf,
  framesDrawn,
  gameStarted,
  roundDone,
  shipLost,
  worldSeen,
} from '@heygrady/hexagonoids-telemetry'
import { record } from '@heygrady/telemetry'

import { DEFAULT_PLAYER_ID } from '../constants'

/** The world and the pictures are summed up over this much time of play, in milliseconds. */
const SUM_UP_EVERY = 10_000
/** How often to look at what is on the screen, in milliseconds. */
const LOOK_EVERY = 250
/** What is nearer to a ship than 16 degrees of Home is on its screen for the simulations, which have no camera. */
const NEAR = (16 * Math.PI) / 180

type Death = FieldsOf<typeof shipLost>

/** One ship, from when it came in until it is lost. */
interface Life {
  shipId: string
  since: number
  /** What the network was that flies it. */
  pilot: Partial<Pick<Death, 'goal' | 'from' | 'generation'>>
  firedAt: number | null
  points: number
  shots: number
  rocksHit: number
  shipsHit: number
  looks: number
  seen: number
}

export interface GameWatcherOptions {
  state: GameState
  /** Makes a test for what is in the picture now. */
  createSeenTest: () => (point: SpatialPoint) => boolean
  /** How far away the camera is. */
  zoom: () => number
  /** Which network flies this player's ship now. */
  pilotOf: (playerId: string) => Life['pilot']
  /** Which game this is, and what the player chose for it. */
  describeGame: () => FieldsOf<typeof gameStarted>
  hasMusic: () => boolean
}

export interface GameWatcher {
  hooks: Required<
    Pick<EngineHooks, 'onCollision' | 'onScoreChanged' | 'onPlayerDied'>
  >
  /** Call this for each picture, when everything has moved, with the milliseconds since the last one. */
  look: (milliseconds: number) => void
}

const round = (number: number, digits = 0) => Number(number.toFixed(digits))
const isPerson = (playerId: string) => playerId === DEFAULT_PLAYER_ID
const nameOf = (playerId = '') => (isPerson(playerId) ? 'me' : playerId)

const emptySums = () => ({
  looks: 0,
  rocks: 0,
  fewest: Number.POSITIVE_INFINITY,
  most: 0,
  ships: 0,
  company: 0,
  near: { looks: 0, rocks: 0, ships: 0, company: 0 },
})

const nearOn = perWorld((world) => closenessOn(world, NEAR))

/**
 * Watches a game and records it: each ship that is lost, each round, and every ten seconds what was around the player and how
 * smoothly it ran. It only reads the game.
 */
export function watchGame({
  state,
  createSeenTest,
  zoom,
  pilotOf,
  describeGame,
  hasMusic,
}: GameWatcherOptions): GameWatcher {
  const lives = new Map<string, Life>()
  /** How a ship is being lost, by its id. The engine says what touched before it says who is lost. */
  const crashes = new Map<
    string,
    Pick<Death, 'cause' | 'by' | 'speed' | 'thrust' | 'seenLast'>
  >()
  const isNear = (a: SpatialPoint, b: SpatialPoint) =>
    a.x * b.x + a.y * b.y + a.z * b.z > nearOn(state.world)

  let startedAt: number | null = null
  let roundBegan = 0
  let isRoundOn = false
  let rounds = 0

  let sinceLook = 0
  let sums = emptySums()
  let times: number[] = []
  let played = 0

  const lookForGame = () => {
    if (state.players.size === 0 || state.startedAt === startedAt) return
    startedAt = state.startedAt
    lives.clear()
    rounds = 0
    isRoundOn = false
    record(gameStarted, describeGame())
  }

  const lookForRounds = () => {
    const isOn = state.endedAt === null
    if (isOn && !isRoundOn) roundBegan = state.now
    isRoundOn = isOn
    if (state.rounds.length <= rounds) return
    rounds = state.rounds.length
    const scores = state.rounds[rounds - 1] ?? []
    record(roundDone, {
      number: rounds,
      seconds: round((state.now - roundBegan) / 1000, 1),
      points: Object.fromEntries(
        scores.map(({ playerId, score }) => [nameOf(playerId), score])
      ),
    })
  }

  const lookForShips = () => {
    for (const { id, playerId, firedAt } of state.ships.values()) {
      let life = lives.get(playerId)
      if (life?.shipId !== id) {
        life = {
          shipId: id,
          since: state.now,
          pilot: pilotOf(playerId),
          firedAt: null,
          points: 0,
          shots: 0,
          rocksHit: 0,
          shipsHit: 0,
          looks: 0,
          seen: 0,
        }
        lives.set(playerId, life)
      }
      if (firedAt === life.firedAt) continue
      life.firedAt = firedAt
      life.shots++
    }
  }

  const lookAround = () => {
    let rocks = 0
    let ships = 0
    const isInPicture = createSeenTest()
    for (const rock of state.rocks.values()) if (isInPicture(rock)) rocks++
    for (const ship of state.ships.values()) {
      if (isPerson(ship.playerId)) continue
      const isSeen = isInPicture(ship)
      if (isSeen) ships++
      const life = lives.get(ship.playerId)
      if (life === undefined) continue
      life.looks++
      if (isSeen) life.seen++
    }
    sums.looks++
    sums.rocks += rocks
    sums.fewest = Math.min(sums.fewest, rocks)
    sums.most = Math.max(sums.most, rocks)
    sums.ships += ships
    if (ships > 0) sums.company++
    lookNear()
  }

  /** The same around the person's ship, while there is one. */
  const lookNear = () => {
    const { shipId } = state.players.get(DEFAULT_PLAYER_ID) ?? {}
    const own = state.ships.get(shipId ?? '')
    if (own === undefined) return
    const { near } = sums
    let ships = 0
    for (const rock of state.rocks.values()) if (isNear(own, rock)) near.rocks++
    for (const ship of state.ships.values()) {
      if (ship !== own && isNear(own, ship)) ships++
    }
    near.looks++
    near.ships += ships
    if (ships > 0) near.company++
  }

  const recordWorld = () => {
    const { looks, rocks, fewest, most, ships, company, near } = sums
    sums = emptySums()
    if (looks === 0 || state.players.size === 0) return
    record(worldSeen, {
      version: 2,
      seconds: round(played / 1000),
      rocks: round(rocks / looks, 1),
      fewest,
      most,
      ships: round(ships / looks, 1),
      company: round(company / looks, 2),
      ...(near.looks > 0 && {
        near: {
          rocks: round(near.rocks / near.looks, 1),
          ships: round(near.ships / near.looks, 1),
          company: round(near.company / near.looks, 2),
        },
      }),
      zoom: round(zoom(), 1),
    })
  }

  const recordFrames = () => {
    times.sort((a, b) => a - b)
    const at = (part: number) => times[Math.floor(part * times.length)] ?? 0
    const median = at(0.5)
    let dropped = 0
    for (const time of times) {
      dropped += Math.max(0, Math.round(time / median) - 1)
    }
    // Only Chrome tells it.
    const { memory } = performance as { memory?: { usedJSHeapSize: number } }
    record(framesDrawn, {
      pictures: times.length,
      median: round(median, 1),
      slowest: round(at(0.99), 1),
      dropped,
      ...(memory && { memory: round(memory.usedJSHeapSize / 1024 / 1024) }),
      ships: state.ships.size,
      music: hasMusic(),
    })
    times = []
  }

  return {
    hooks: {
      onCollision: (a, b, type) => {
        const bullet = state.bullets.get(a.id)
        const shooter = bullet && lives.get(bullet.playerId)
        if (type === 'bullet-rock') {
          if (shooter !== undefined) shooter.rocksHit++
          return
        }
        if (type === 'bullet-ship' && shooter !== undefined) shooter.shipsHit++

        const lose = (id: string, cause: Death['cause'], by: Death['by']) => {
          const ship = state.ships.get(id)
          if (ship === undefined) return
          const { thrustPressedAt } = state.players.get(ship.playerId) ?? {}
          crashes.set(id, {
            cause,
            ...(by !== undefined && { by }),
            speed: round(
              ship.angularVelocity.length() / (MAX_SPEED * state.world.stretch),
              2
            ),
            thrust: thrustPressedAt != null,
            ...(!isPerson(ship.playerId) && {
              seenLast: createSeenTest()(ship),
            }),
          })
        }
        const ownerOf = (id: string) => nameOf(state.ships.get(id)?.playerId)
        if (type === 'ship-rock') {
          lose(a.id, 'rock', state.rocks.get(b.id)?.size)
        } else if (type === 'bullet-ship') {
          lose(b.id, 'shot', nameOf(bullet?.playerId))
        } else {
          lose(a.id, 'ship', ownerOf(b.id))
          lose(b.id, 'ship', ownerOf(a.id))
        }
      },
      onScoreChanged: (playerId, _score, delta) => {
        const life = lives.get(playerId)
        if (life !== undefined) life.points += delta
      },
      onPlayerDied: (playerId) => {
        const life = lives.get(playerId)
        if (life === undefined) return
        lives.delete(playerId)
        const { shipId, since, pilot, looks, seen } = life
        const { points, shots, rocksHit, shipsHit } = life
        const crash = crashes.get(shipId) ?? { cause: 'unknown' as const }
        crashes.delete(shipId)
        record(shipLost, {
          version: 2,
          who: nameOf(playerId),
          ...pilot,
          ...crash,
          seconds: round((state.now - since) / 1000, 1),
          points,
          shots,
          rocksHit,
          shipsHit,
          ...(!isPerson(playerId) &&
            looks > 0 && { seen: round(seen / looks, 2) }),
        })
      },
    },
    look: (milliseconds) => {
      lookForGame()
      lookForShips()
      lookForRounds()
      // The first picture after a pause has no time.
      if (milliseconds > 0) times.push(milliseconds)
      played += milliseconds
      sinceLook += milliseconds
      if (sinceLook >= LOOK_EVERY) {
        sinceLook = 0
        lookAround()
      }
      if (played < SUM_UP_EVERY) return
      recordWorld()
      recordFrames()
      played = 0
    },
  }
}
