import {
  type BulletState,
  type BurstFuel,
  type CollisionType,
  type EngineHooks,
  type EngineInstance,
  type EngineOptions,
  type GameState,
  type PlayerInputs,
  Quaternion,
  type RockState,
  type RoundScore,
  type ShipState,
  type SpatialPoint,
  Vector3,
  type World,
  type WorldId,
  HOME,
} from '@heygrady/hexagonoids-engine'
import {
  setWasmSimulationRuntime,
  type WasmCollisionKind,
  type WasmGameEvent,
  type WasmGameHandle,
  type WasmGameHostHooks,
  type WasmGameInput,
  WasmGameRuntime,
  WASM_BULLET_STRIDE,
  WASM_PLAYER_STRIDE,
  WASM_ROCK_STRIDE,
  WASM_SHIP_STRIDE,
} from '@heygrady/hexagonoids-environment'
import { createRNG, type RNG } from '@neat-evolution/utils'

import { DEFAULT_PLAYER_ID } from '../constants'

export const DEFAULT_WASM_URL = '/wasm/hexagonoids_wasm.wasm'

const BURST_FUELS: readonly BurstFuel[] = ['both', 'rocks', 'ships']

const GLOBAL_RUNTIME_KEY = Symbol.for(
  '@heygrady/hexagonoids-app/wasmGameRuntime'
)
let cachedRuntime: WasmGameRuntime | null = null
let pendingRuntime: Promise<WasmGameRuntime> | null = null

function getCachedRuntime(): WasmGameRuntime | null {
  if (cachedRuntime !== null) return cachedRuntime
  const shared = (globalThis as Record<symbol, WasmGameRuntime | undefined>)[
    GLOBAL_RUNTIME_KEY
  ]
  if (shared !== undefined) {
    cachedRuntime = shared
    return shared
  }
  return null
}

function setCachedRuntime(runtime: WasmGameRuntime): WasmGameRuntime {
  cachedRuntime = runtime
  ;(globalThis as Record<symbol, WasmGameRuntime | undefined>)[
    GLOBAL_RUNTIME_KEY
  ] = runtime
  return runtime
}

function getNodeBuiltin(id: string): unknown {
  if (
    typeof process === 'undefined' ||
    typeof process.versions?.node !== 'string'
  ) {
    return undefined
  }
  const getBuiltin = (
    process as unknown as { getBuiltinModule?: (moduleId: string) => unknown }
  ).getBuiltinModule
  return typeof getBuiltin === 'function' ? getBuiltin(id) : undefined
}

function tryLoadWasmBytesInNode(): Uint8Array | null {
  try {
    const fs = getNodeBuiltin('node:fs') as
      | {
          existsSync: (p: string) => boolean
          readFileSync: (p: string) => Uint8Array
        }
      | undefined
    const path = getNodeBuiltin('node:path') as
      | {
          dirname: (p: string) => string
          resolve: (...parts: string[]) => string
        }
      | undefined
    const url = getNodeBuiltin('node:url') as
      | { fileURLToPath: (u: string) => string }
      | undefined
    if (!fs || !path || !url) return null

    let dir = path.dirname(url.fileURLToPath(import.meta.url))
    let root = dir
    for (let i = 0; i < 8; i++) {
      if (fs.existsSync(path.resolve(dir, 'Cargo.toml'))) {
        root = dir
        break
      }
      const parent = path.dirname(dir)
      if (parent === dir) break
      dir = parent
    }

    const candidates = [
      path.resolve(root, 'apps/hexagonoids/public/wasm/hexagonoids_wasm.wasm'),
      path.resolve(
        root,
        'target/wasm32-unknown-unknown/release/hexagonoids_wasm.wasm'
      ),
      path.resolve(
        root,
        'packages/hexagonoids-environment/dist/wasm/hexagonoids_wasm.wasm'
      ),
    ]
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        const raw = fs.readFileSync(candidate)
        // Copy into the current JS realm's Uint8Array (fixes jsdom `instanceof Uint8Array` mismatch).
        const copy = new Uint8Array(raw.byteLength)
        copy.set(raw)
        return copy
      }
    }
  } catch {
    // Fall through to async browser fetch
  }
  return null
}

/** Synchronously return the cached runtime, or load it synchronously in Node/Vitest. */
export function getWasmGameRuntimeSync(): WasmGameRuntime | null {
  const existing = getCachedRuntime()
  if (existing !== null) return existing
  const bytes = tryLoadWasmBytesInNode()
  if (bytes !== null) {
    return setCachedRuntime(WasmGameRuntime.createSync(bytes))
  }
  return null
}

/** Fetch and instantiate the WASM game runtime once (shared singleton). */
export function preloadWasmGameRuntime(
  url: string = DEFAULT_WASM_URL
): Promise<WasmGameRuntime> {
  const existing = getCachedRuntime()
  if (existing !== null) return Promise.resolve(existing)
  if (pendingRuntime !== null) return pendingRuntime

  const bytes = tryLoadWasmBytesInNode()
  if (bytes !== null) {
    const runtime = setCachedRuntime(WasmGameRuntime.createSync(bytes))
    setWasmSimulationRuntime(runtime)
    return Promise.resolve(runtime)
  }

  pendingRuntime = fetch(url)
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(
          `Failed to load hexagonoids WASM (${response.status} ${response.statusText})`
        )
      }
      const buffer = await response.arrayBuffer()
      const rt = await WasmGameRuntime.create(buffer)
      cachedRuntime = rt
      setWasmSimulationRuntime(rt)
      return rt
    })
    .catch((err) => {
      pendingRuntime = null
      throw err
    })
  return pendingRuntime
}

export function setWasmGameRuntime(runtime: WasmGameRuntime | null): void {
  cachedRuntime = runtime
  setWasmSimulationRuntime(runtime)
  pendingRuntime = null
}

function toPlayerKey(id: number): string {
  return id === 0 ? DEFAULT_PLAYER_ID : `opponent-${id}`
}

function toPlayerNum(key: string): number | undefined {
  if (key === DEFAULT_PLAYER_ID) return 0
  if (key.startsWith('opponent-')) {
    const n = Number(key.slice('opponent-'.length))
    if (Number.isInteger(n) && n >= 1) return n
  }
  return undefined
}

function optNum(v: number): number | null {
  return Number.isNaN(v) ? null : v
}

function toBurstFuel(code: number): BurstFuel {
  return BURST_FUELS[code] ?? 'both'
}

function collisionMeta(kind: WasmCollisionKind): {
  type: CollisionType
  aType: 'ship' | 'rock' | 'bullet'
  bType: 'ship' | 'rock' | 'bullet'
} {
  // Matches WasmCollisionKind enum: 0=BulletRock, 1=ShipRock, 2=BulletShip, 3=ShipShip.
  switch (kind) {
    case 0:
      return { type: 'bullet-rock', aType: 'bullet', bType: 'rock' }
    case 1:
      return { type: 'ship-rock', aType: 'ship', bType: 'rock' }
    case 2:
      return { type: 'bullet-ship', aType: 'bullet', bType: 'ship' }
    default:
      return { type: 'ship-ship', aType: 'ship', bType: 'ship' }
  }
}

type PlayerVisibility = 'visible' | 'inactive' | 'hidden'

interface PressState {
  leftPressedAt: number | null
  rightPressedAt: number | null
  thrustPressedAt: number | null
}

interface SavedWorldHandle {
  handle: WasmGameHandle
  world: World
  origins: Map<string, WorldId>
  burstFuels: Map<string, BurstFuel>
  pressTimes: Map<string, PressState>
  visibility: Map<string, PlayerVisibility>
  rounds: GameState['rounds']
  lastScores: Map<string, number>
  rockGrowth: number
}

export interface WasmEngineInstance extends EngineInstance {
  readonly isWasm: true
  startArena(opponents: number, rocks: number): void
  startOverseer(globeRocks: number, opponents: number): void
  setOpponents(count: number): void
  startPlayer(playerId: string): void
  destroyShip(shipId: string): void
  startNextRound(playerId: string, place: SpatialPoint): void
  startNextGame(playerId: string, place: SpatialPoint): void
  startWithCountdown(playerId: string): void
  hasNextRound(): boolean
  pointsOf(playerId: string): number
  setMeteredFire(enabled: boolean): void
  setOpponentLives(lives: number): void
  setRockSupply(enabled: boolean): void
  setGlobeRocks(rocks: number): void
  spawnRockAt(
    point: SpatialPoint,
    size: 0 | 1 | 2,
    angularVelocity?: SpatialPoint
  ): string
  clearRocks(): void
  setPlayerScore(playerId: string, score: number): void
  setPlayerLives(playerId: string, lives: number): void
  killPlayer(playerId: string): void
  setWorld(world: World): void
  saveWorldCopy(worldId: WorldId): void
  restoreWorldCopy(worldId: WorldId): boolean
  setPlayerVisibility(playerId: string, mode: PlayerVisibility): void
  setPlayerOrigin(playerId: string, from: WorldId): void
  syncState(): void
  dispose(): void
}

export interface CreateWasmEngineOptions extends EngineOptions {
  runtime?: WasmGameRuntime
}

export function createWasmEngine(
  options?: CreateWasmEngineOptions
): WasmEngineInstance {
  const runtime = options?.runtime ?? getWasmGameRuntimeSync()
  if (runtime === null) {
    throw new Error(
      'createWasmEngine: WASM runtime not loaded. Call preloadWasmGameRuntime() before mounting.'
    )
  }

  let seed = options?.seed ?? 'hexagonoids'
  let rng: RNG = createRNG(seed)
  let currentWorld: World = options?.world ?? HOME
  let activeHooks: EngineHooks | undefined = options?.hooks

  // Tiny TS side-maps for UI/ecological metadata that Rust does not store.
  let playerOrigins = new Map<string, WorldId>()
  let playerBurstFuels = new Map<string, BurstFuel>()
  let pressTimes = new Map<string, PressState>()
  let playerVisibility = new Map<string, PlayerVisibility>()
  let lastScores = new Map<string, number>()
  const savedWorlds = new Map<WorldId, SavedWorldHandle>()

  const hostHooks: WasmGameHostHooks = {
    isRockOnScreen: (x, y, z) => {
      const fn = activeHooks?.isRockOnScreen
      return fn === undefined ? false : fn({ x, y, z })
    },
    getRegenerationPosition: (playerId) => {
      const fn = activeHooks?.getRegenerationPosition
      return fn === undefined ? undefined : fn(toPlayerKey(playerId))
    },
    verifyCollision: (kind, aId, bId) => {
      const fn = activeHooks?.verifyCollision
      if (fn === undefined) return true
      const { type, aType, bType } = collisionMeta(kind)
      return fn(
        { id: String(aId), type: aType },
        { id: String(bId), type: bType },
        type
      )
    },
  }

  const createHandleForWorld = (world: World): WasmGameHandle =>
    runtime.createGame({
      worldRadius: world.radius,
      stretch: world.stretch,
      seed,
      emitDetailEvents: true,
      hooks: hostHooks,
    })

  let handle = createHandleForWorld(currentWorld)

  const state: GameState = {
    ships: new Map(),
    rocks: new Map(),
    bullets: new Map(),
    players: new Map(),
    now: 0,
    mode: options?.mode ?? 'arena',
    world: currentWorld,
    useFastThrust: options?.useFastThrust ?? true,
    rockSupply: true,
    meteredFire: true,
    opponentLives: 4,
    globeRocks: 0,
    rockGrowth: 0,
    startedAt: null,
    roundStartedAt: null,
    endedAt: null,
    rounds: [],
    nextRoundAt: null,
  }

  const captureMetadataFromState = (): void => {
    for (const [id, player] of state.players) {
      playerOrigins.set(id, player.from)
      playerBurstFuels.set(id, player.burstFuel)
    }
  }

  const syncHeader = (): void => {
    const header = handle.getHeader()
    state.now = header.now
    state.mode = header.mode
    state.startedAt = header.startedAt
    state.roundStartedAt = header.roundStartedAt
    state.endedAt = header.endedAt
    state.nextRoundAt = header.nextRoundAt
    state.meteredFire = header.meteredFire
    state.opponentLives = header.opponentLives
    state.globeRocks = header.globeRocks
    state.rockSupply = header.rockSupply
    if (header.roundsLen === 0 && state.rounds.length > 0) {
      state.rounds = []
    }
  }

  const syncState = (): void => {
    captureMetadataFromState()
    const header = handle.getHeader()
    const prevRoundsLen = state.rounds.length

    state.now = header.now
    state.mode = header.mode
    state.startedAt = header.startedAt
    state.roundStartedAt = header.roundStartedAt
    state.endedAt = header.endedAt
    state.nextRoundAt = header.nextRoundAt
    state.meteredFire = header.meteredFire
    state.opponentLives = header.opponentLives
    state.globeRocks = header.globeRocks
    state.rockSupply = header.rockSupply

    // Sync players (reusing existing PlayerState objects)
    const playersView = handle.getPlayersView()
    const seenPlayers = new Set<string>()
    for (let i = 0; i < header.playerCount; i++) {
      const b = i * WASM_PLAYER_STRIDE
      const id = toPlayerKey(playersView[b] ?? 0)
      const vis = playerVisibility.get(id) ?? 'visible'
      if (vis === 'hidden') continue
      seenPlayers.add(id)

      const opponent = (playersView[b + 1] ?? 0) !== 0
      const alive = vis === 'inactive' ? false : (playersView[b + 2] ?? 0) !== 0
      const score = playersView[b + 3] ?? 0
      const roundPoints = playersView[b + 4] ?? 0
      const lives = vis === 'inactive' ? 0 : (playersView[b + 5] ?? 0)
      const burst = playersView[b + 6] ?? 1
      const burstShots = playersView[b + 7] ?? 0
      const fireWait = playersView[b + 8] ?? 0
      const burstFuel =
        playerBurstFuels.get(id) ?? toBurstFuel(playersView[b + 9] ?? 0)
      const rawShipId = playersView[b + 10] ?? Number.NaN
      const shipId =
        vis === 'inactive' || Number.isNaN(rawShipId) ? null : String(rawShipId)
      const startedAt =
        vis === 'inactive' ? null : optNum(playersView[b + 11] ?? Number.NaN)
      const diedAt = optNum(playersView[b + 12] ?? Number.NaN)
      const regeneratedAt = optNum(playersView[b + 13] ?? Number.NaN)
      const from = playerOrigins.get(id) ?? currentWorld.id
      const press = pressTimes.get(id)

      const existing = state.players.get(id)
      if (existing !== undefined) {
        existing.opponent = opponent
        existing.from = from
        existing.alive = alive
        existing.score = score
        existing.roundPoints = roundPoints
        existing.lives = lives
        existing.burst = burst
        existing.burstShots = burstShots
        existing.fireWait = fireWait
        existing.burstFuel = burstFuel
        existing.shipId = shipId
        existing.startedAt = startedAt
        existing.diedAt = diedAt
        existing.regeneratedAt = regeneratedAt
        existing.leftPressedAt = press?.leftPressedAt ?? null
        existing.rightPressedAt = press?.rightPressedAt ?? null
        existing.thrustPressedAt = press?.thrustPressedAt ?? null
      } else {
        state.players.set(id, {
          id,
          opponent,
          from,
          alive,
          score,
          roundPoints,
          lives,
          burst,
          burstShots,
          fireWait,
          burstFuel,
          shipId,
          startedAt,
          diedAt,
          regeneratedAt,
          leftPressedAt: press?.leftPressedAt ?? null,
          rightPressedAt: press?.rightPressedAt ?? null,
          thrustPressedAt: press?.thrustPressedAt ?? null,
        })
      }
      lastScores.set(id, score)
    }
    for (const key of state.players.keys()) {
      if (!seenPlayers.has(key)) state.players.delete(key)
    }

    // Track completed rounds from header.roundsLen
    if (header.roundsLen === 0) {
      if (prevRoundsLen > 0) state.rounds = []
    } else if (header.roundsLen > prevRoundsLen) {
      const roundScores: RoundScore[] = []
      for (const player of state.players.values()) {
        roundScores.push({
          playerId: player.id,
          score: player.score,
          made: player.roundPoints,
        })
      }
      state.rounds = [...state.rounds, roundScores]
    }

    // Sync ships (reusing existing ShipState objects)
    const shipsView = handle.getShipsView()
    const seenShips = new Set<string>()
    for (let i = 0; i < header.shipCount; i++) {
      const b = i * WASM_SHIP_STRIDE
      const id = String(shipsView[b] ?? 0)
      seenShips.add(id)

      const playerId = toPlayerKey(shipsView[b + 1] ?? 0)
      const x = shipsView[b + 2] ?? 0
      const y = shipsView[b + 3] ?? 0
      const z = shipsView[b + 4] ?? 0
      const qx = shipsView[b + 5] ?? 0
      const qy = shipsView[b + 6] ?? 0
      const qz = shipsView[b + 7] ?? 0
      const qw = shipsView[b + 8] ?? 1
      const wx = shipsView[b + 9] ?? 0
      const wy = shipsView[b + 10] ?? 0
      const wz = shipsView[b + 11] ?? 0
      const yaw = shipsView[b + 12] ?? 0
      const firedAt = optNum(shipsView[b + 13] ?? Number.NaN)

      const existing = state.ships.get(id)
      if (existing !== undefined) {
        existing.playerId = playerId
        existing.x = x
        existing.y = y
        existing.z = z
        existing.orientation.x = qx
        existing.orientation.y = qy
        existing.orientation.z = qz
        existing.orientation.w = qw
        existing.angularVelocity.x = wx
        existing.angularVelocity.y = wy
        existing.angularVelocity.z = wz
        existing.yaw = yaw
        existing.alive = true
        existing.firedAt = firedAt
      } else {
        state.ships.set(id, {
          id,
          playerId,
          orientation: new Quaternion(qx, qy, qz, qw),
          x,
          y,
          z,
          angularVelocity: new Vector3(wx, wy, wz),
          yaw,
          alive: true,
          firedAt,
        })
      }
    }
    for (const key of state.ships.keys()) {
      if (!seenShips.has(key)) state.ships.delete(key)
    }

    // Sync rocks (reusing existing RockState objects)
    const rocksView = handle.getRocksView()
    const seenRocks = new Set<string>()
    for (let i = 0; i < header.rockCount; i++) {
      const b = i * WASM_ROCK_STRIDE
      const id = String(rocksView[b] ?? 0)
      seenRocks.add(id)

      const size = (rocksView[b + 1] ?? 2) as 0 | 1 | 2
      const value = rocksView[b + 2] ?? 0
      const x = rocksView[b + 3] ?? 0
      const y = rocksView[b + 4] ?? 0
      const z = rocksView[b + 5] ?? 0
      const qx = rocksView[b + 6] ?? 0
      const qy = rocksView[b + 7] ?? 0
      const qz = rocksView[b + 8] ?? 0
      const qw = rocksView[b + 9] ?? 1
      const wx = rocksView[b + 10] ?? 0
      const wy = rocksView[b + 11] ?? 0
      const wz = rocksView[b + 12] ?? 0

      const existing = state.rocks.get(id)
      if (existing !== undefined) {
        existing.size = size
        existing.value = value
        existing.x = x
        existing.y = y
        existing.z = z
        existing.orientation.x = qx
        existing.orientation.y = qy
        existing.orientation.z = qz
        existing.orientation.w = qw
        existing.angularVelocity.x = wx
        existing.angularVelocity.y = wy
        existing.angularVelocity.z = wz
      } else {
        state.rocks.set(id, {
          id,
          orientation: new Quaternion(qx, qy, qz, qw),
          x,
          y,
          z,
          angularVelocity: new Vector3(wx, wy, wz),
          size,
          value,
        })
      }
    }
    for (const key of state.rocks.keys()) {
      if (!seenRocks.has(key)) state.rocks.delete(key)
    }

    // Sync bullets (reusing existing BulletState objects)
    const bulletsView = handle.getBulletsView()
    const seenBullets = new Set<string>()
    for (let i = 0; i < header.bulletCount; i++) {
      const b = i * WASM_BULLET_STRIDE
      const id = String(bulletsView[b] ?? 0)
      seenBullets.add(id)

      const playerId = toPlayerKey(bulletsView[b + 1] ?? 0)
      const x = bulletsView[b + 2] ?? 0
      const y = bulletsView[b + 3] ?? 0
      const z = bulletsView[b + 4] ?? 0
      const qx = bulletsView[b + 5] ?? 0
      const qy = bulletsView[b + 6] ?? 0
      const qz = bulletsView[b + 7] ?? 0
      const qw = bulletsView[b + 8] ?? 1
      const wx = bulletsView[b + 9] ?? 0
      const wy = bulletsView[b + 10] ?? 0
      const wz = bulletsView[b + 11] ?? 0
      const firedAt = optNum(bulletsView[b + 12] ?? Number.NaN)
      const isFromAfar = (bulletsView[b + 13] ?? 0) !== 0

      const existing = state.bullets.get(id)
      if (existing !== undefined) {
        existing.playerId = playerId
        existing.x = x
        existing.y = y
        existing.z = z
        existing.orientation.x = qx
        existing.orientation.y = qy
        existing.orientation.z = qz
        existing.orientation.w = qw
        existing.angularVelocity.x = wx
        existing.angularVelocity.y = wy
        existing.angularVelocity.z = wz
        existing.firedAt = firedAt
        existing.isFromAfar = isFromAfar
      } else {
        state.bullets.set(id, {
          id,
          orientation: new Quaternion(qx, qy, qz, qw),
          x,
          y,
          z,
          angularVelocity: new Vector3(wx, wy, wz),
          firedAt,
          playerId,
          isFromAfar,
        })
      }
    }
    for (const key of state.bullets.keys()) {
      if (!seenBullets.has(key)) state.bullets.delete(key)
    }
  }

  const ensureRockForEvent = (
    id: string,
    size: number,
    x: number,
    y: number,
    z: number,
    qx: number,
    qy: number,
    qz: number,
    qw: number
  ): void => {
    const existing = state.rocks.get(id)
    if (existing !== undefined) {
      existing.size = size as 0 | 1 | 2
      existing.x = x
      existing.y = y
      existing.z = z
      existing.orientation.x = qx
      existing.orientation.y = qy
      existing.orientation.z = qz
      existing.orientation.w = qw
    } else {
      const rock: RockState = {
        id,
        size: size as 0 | 1 | 2,
        value: 0,
        x,
        y,
        z,
        orientation: new Quaternion(qx, qy, qz, qw),
        angularVelocity: new Vector3(0, 0, 0),
      }
      state.rocks.set(id, rock)
    }
  }

  const ensureShipForEvent = (
    id: string,
    x: number,
    y: number,
    z: number,
    qx: number,
    qy: number,
    qz: number,
    qw: number,
    yaw: number
  ): void => {
    const existing = state.ships.get(id)
    if (existing !== undefined) {
      existing.x = x
      existing.y = y
      existing.z = z
      existing.orientation.x = qx
      existing.orientation.y = qy
      existing.orientation.z = qz
      existing.orientation.w = qw
      existing.yaw = yaw
    } else {
      const ship: ShipState = {
        id,
        playerId: DEFAULT_PLAYER_ID,
        x,
        y,
        z,
        orientation: new Quaternion(qx, qy, qz, qw),
        angularVelocity: new Vector3(0, 0, 0),
        yaw,
        alive: true,
        firedAt: null,
      }
      state.ships.set(id, ship)
    }
  }

  const ensureBulletForEvent = (
    id: string,
    x: number,
    y: number,
    z: number
  ): void => {
    const existing = state.bullets.get(id)
    if (existing !== undefined) {
      existing.x = x
      existing.y = y
      existing.z = z
    } else {
      const bullet: BulletState = {
        id,
        playerId: DEFAULT_PLAYER_ID,
        x,
        y,
        z,
        orientation: new Quaternion(0, 0, 0, 1),
        angularVelocity: new Vector3(0, 0, 0),
        firedAt: null,
        isFromAfar: false,
      }
      state.bullets.set(id, bullet)
    }
  }

  const dispatchEvents = (
    events: readonly WasmGameEvent[],
    hooks?: EngineHooks
  ): void => {
    if (hooks === undefined || events.length === 0) return
    for (const ev of events) {
      switch (ev.type) {
        case 'bulletRockCollision': {
          const bulletId = String(ev.bulletId)
          const rockId = String(ev.rockId)
          ensureBulletForEvent(bulletId, ev.bulletX, ev.bulletY, ev.bulletZ)
          ensureRockForEvent(
            rockId,
            ev.rockSize,
            ev.rockX,
            ev.rockY,
            ev.rockZ,
            ev.rockQx,
            ev.rockQy,
            ev.rockQz,
            ev.rockQw
          )
          hooks.onCollision?.(
            { id: bulletId, type: 'bullet' },
            { id: rockId, type: 'rock' },
            'bullet-rock'
          )
          break
        }
        case 'shipRockCollisionDetail': {
          const shipId = String(ev.shipId)
          const rockId = String(ev.rockId)
          ensureShipForEvent(
            shipId,
            ev.shipX,
            ev.shipY,
            ev.shipZ,
            ev.shipQx,
            ev.shipQy,
            ev.shipQz,
            ev.shipQw,
            ev.shipYaw
          )
          ensureRockForEvent(
            rockId,
            ev.rockSize,
            ev.rockX,
            ev.rockY,
            ev.rockZ,
            ev.rockQx,
            ev.rockQy,
            ev.rockQz,
            ev.rockQw
          )
          hooks.onCollision?.(
            { id: shipId, type: 'ship' },
            { id: rockId, type: 'rock' },
            'ship-rock'
          )
          break
        }
        case 'bulletShipCollisionDetail': {
          const bulletId = String(ev.bulletId)
          const shipId = String(ev.shipId)
          ensureBulletForEvent(bulletId, ev.bulletX, ev.bulletY, ev.bulletZ)
          ensureShipForEvent(
            shipId,
            ev.shipX,
            ev.shipY,
            ev.shipZ,
            ev.shipQx,
            ev.shipQy,
            ev.shipQz,
            ev.shipQw,
            ev.shipYaw
          )
          hooks.onCollision?.(
            { id: bulletId, type: 'bullet' },
            { id: shipId, type: 'ship' },
            'bullet-ship'
          )
          break
        }
        case 'shipShipCollision': {
          const shipAId = String(ev.shipAId)
          const shipBId = String(ev.shipBId)
          ensureShipForEvent(
            shipAId,
            ev.shipAX,
            ev.shipAY,
            ev.shipAZ,
            ev.shipAQx,
            ev.shipAQy,
            ev.shipAQz,
            ev.shipAQw,
            ev.shipAYaw
          )
          ensureShipForEvent(
            shipBId,
            ev.shipBX,
            ev.shipBY,
            ev.shipBZ,
            ev.shipBQx,
            ev.shipBQy,
            ev.shipBQz,
            ev.shipBQw,
            ev.shipBYaw
          )
          hooks.onCollision?.(
            { id: shipAId, type: 'ship' },
            { id: shipBId, type: 'ship' },
            'ship-ship'
          )
          break
        }
        case 'scoreChanged': {
          const playerKey = toPlayerKey(ev.playerId)
          const gained = ev.points
          const total = (lastScores.get(playerKey) ?? 0) + gained
          lastScores.set(playerKey, total)
          hooks.onScoreChanged?.(playerKey, total, gained)
          break
        }
        case 'playerDied': {
          hooks.onPlayerDied?.(toPlayerKey(ev.playerId))
          break
        }
        case 'playerRegenerated': {
          hooks.onPlayerRegenerated?.(toPlayerKey(ev.playerId))
          break
        }
        case 'gameOver': {
          hooks.onGameOver?.(toPlayerKey(ev.playerId))
          break
        }
        case 'shipRockCollision':
        case 'shipBulletCollision':
          // Detail events carry the full pre-removal poses for these pairs.
          break
      }
    }
  }

  const updatePressTimes = (inputs: PlayerInputs, now: number): void => {
    for (const [key, inp] of Object.entries(inputs)) {
      if (playerVisibility.get(key) === 'hidden') continue
      let p = pressTimes.get(key)
      if (p === undefined) {
        p = { leftPressedAt: null, rightPressedAt: null, thrustPressedAt: null }
        pressTimes.set(key, p)
      }
      if (inp.left && p.leftPressedAt === null) p.leftPressedAt = now
      else if (!inp.left) p.leftPressedAt = null
      if (inp.right && p.rightPressedAt === null) p.rightPressedAt = now
      else if (!inp.right) p.rightPressedAt = null
      if (inp.thrust && p.thrustPressedAt === null) p.thrustPressedAt = now
      else if (!inp.thrust) p.thrustPressedAt = null

      const player = state.players.get(key)
      if (player !== undefined) {
        player.leftPressedAt = p.leftPressedAt
        player.rightPressedAt = p.rightPressedAt
        player.thrustPressedAt = p.thrustPressedAt
      }
    }
  }

  const resetSideMaps = (): void => {
    playerOrigins = new Map()
    playerBurstFuels = new Map()
    pressTimes = new Map()
    playerVisibility = new Map()
    lastScores = new Map()
    state.players.clear()
    state.ships.clear()
    state.rocks.clear()
    state.bullets.clear()
    state.rounds = []
    state.rockGrowth = 0
  }

  const syncWorldMeta = (world: World): void => {
    currentWorld = world
    state.world = world
  }

  const engine: WasmEngineInstance = {
    isWasm: true,
    state,
    get rng() {
      return rng
    },
    tick(inputs, dtMs, hooks = options?.hooks): void {
      captureMetadataFromState()
      // Forward any TS-side mutations of meteredFire / opponentLives / rockSupply
      const headerBefore = handle.getHeader()
      if (state.meteredFire !== headerBefore.meteredFire) {
        handle.setMeteredFire(state.meteredFire)
      }
      if (state.opponentLives !== headerBefore.opponentLives) {
        handle.setOpponentLives(state.opponentLives)
      }
      if (state.rockSupply !== headerBefore.rockSupply) {
        handle.setRockSupply(state.rockSupply)
      }

      updatePressTimes(inputs, state.now)

      const wasmInputs: WasmGameInput[] = []
      for (const [key, inp] of Object.entries(inputs)) {
        const pid = toPlayerNum(key)
        if (pid === undefined) continue
        if (playerVisibility.get(key) === 'hidden') continue
        wasmInputs.push({
          playerId: pid,
          left: inp.left,
          right: inp.right,
          thrust: inp.thrust,
          fire: inp.fire,
        })
      }

      const prevHooks = activeHooks
      activeHooks = hooks
      try {
        handle.step(wasmInputs, dtMs)
        const events = handle.readEvents()
        syncHeader()
        dispatchEvents(events, hooks)
        syncState()
      } finally {
        activeHooks = prevHooks
      }
    },
    landShots(dtMs, hooks = options?.hooks): void {
      engine.tick({}, dtMs, hooks)
    },
    mutate(fn): void {
      const beforeWorld = state.world
      const beforeMetered = state.meteredFire
      const beforeOppLives = state.opponentLives
      const beforeSupply = state.rockSupply
      fn(state)
      captureMetadataFromState()
      if (state.world.id !== beforeWorld.id) {
        syncWorldMeta(state.world)
      }
      if (state.meteredFire !== beforeMetered) {
        handle.setMeteredFire(state.meteredFire)
      }
      if (state.opponentLives !== beforeOppLives) {
        handle.setOpponentLives(state.opponentLives)
      }
      if (state.rockSupply !== beforeSupply) {
        handle.setRockSupply(state.rockSupply)
      }
    },
    reseed(nextSeed, _playerId): void {
      seed = nextSeed
      rng = createRNG(nextSeed)
      resetSideMaps()
      handle.reseed(nextSeed)
      syncState()
    },
    startArena(opponents, rocks): void {
      resetSideMaps()
      handle.setMeteredFire(state.meteredFire)
      handle.setOpponentLives(state.opponentLives)
      handle.setRockSupply(state.rockSupply)
      handle.startArena(opponents, rocks)
      syncState()
    },
    startOverseer(globeRocks, opponents): void {
      resetSideMaps()
      handle.setMeteredFire(state.meteredFire)
      handle.setOpponentLives(state.opponentLives)
      handle.setRockSupply(state.rockSupply)
      handle.startOverseer(globeRocks, opponents)
      syncState()
    },
    setOpponents(count): void {
      handle.setOpponents(count)
      syncState()
    },
    startPlayer(playerId): void {
      const pid = toPlayerNum(playerId)
      if (pid === undefined) return
      handle.startPlayer(pid)
      syncState()
    },
    destroyShip(shipId): void {
      const sid = Number(shipId)
      if (!Number.isFinite(sid)) return
      handle.destroyShip(sid)
      syncState()
    },
    startNextRound(playerId, place): void {
      const pid = toPlayerNum(playerId)
      if (pid === undefined) return
      handle.startNextRound(pid, place)
      syncState()
    },
    startNextGame(playerId, place): void {
      const pid = toPlayerNum(playerId)
      if (pid === undefined) return
      state.rounds = []
      handle.startNextGame(pid, place)
      syncState()
    },
    startWithCountdown(playerId): void {
      const pid = toPlayerNum(playerId)
      if (pid === undefined) return
      handle.startWithCountdown(pid)
      syncState()
    },
    hasNextRound(): boolean {
      return handle.hasNextRound()
    },
    pointsOf(playerId): number {
      const pid = toPlayerNum(playerId)
      if (pid === undefined) return 0
      return handle.pointsOf(pid)
    },
    setMeteredFire(enabled): void {
      state.meteredFire = enabled
      handle.setMeteredFire(enabled)
    },
    setOpponentLives(lives): void {
      state.opponentLives = lives
      handle.setOpponentLives(lives)
    },
    setRockSupply(enabled): void {
      state.rockSupply = enabled
      handle.setRockSupply(enabled)
    },
    setGlobeRocks(rocks): void {
      state.globeRocks = rocks
      handle.setGlobeRocks(rocks)
    },
    spawnRockAt(point, size, angularVelocity): string {
      const id = handle.spawnRockAt(
        point.x,
        point.y,
        point.z,
        angularVelocity?.x ?? 0,
        angularVelocity?.y ?? 0,
        angularVelocity?.z ?? 0,
        size
      )
      syncState()
      return String(id)
    },
    clearRocks(): void {
      handle.clearRocks()
      syncState()
    },
    setPlayerScore(playerId, score): void {
      const pid = toPlayerNum(playerId)
      if (pid === undefined) return
      handle.setPlayerScore(pid, score)
      syncState()
    },
    setPlayerLives(playerId, lives): void {
      const pid = toPlayerNum(playerId)
      if (pid === undefined) return
      handle.setPlayerLives(pid, lives)
      syncState()
    },
    killPlayer(playerId): void {
      const pid = toPlayerNum(playerId)
      if (pid === undefined) return
      handle.killPlayer(pid)
      syncState()
    },
    setWorld(world): void {
      if (world.id === currentWorld.id) return
      handle.dispose()
      syncWorldMeta(world)
      resetSideMaps()
      handle = createHandleForWorld(world)
      syncState()
    },
    saveWorldCopy(worldId): void {
      captureMetadataFromState()
      const previous = savedWorlds.get(worldId)
      if (previous !== undefined && previous.handle !== handle) {
        previous.handle.dispose()
      }
      savedWorlds.set(worldId, {
        handle,
        world: currentWorld,
        origins: new Map(playerOrigins),
        burstFuels: new Map(playerBurstFuels),
        pressTimes: new Map(
          [...pressTimes.entries()].map(([k, v]) => [k, { ...v }])
        ),
        visibility: new Map(playerVisibility),
        rounds: [...state.rounds],
        lastScores: new Map(lastScores),
        rockGrowth: state.rockGrowth,
      })
      // Detach the saved handle and give the active adapter a fresh handle
      resetSideMaps()
      handle = createHandleForWorld(currentWorld)
      syncState()
    },
    restoreWorldCopy(worldId): boolean {
      const saved = savedWorlds.get(worldId)
      if (saved === undefined) return false
      if (handle !== saved.handle) {
        handle.dispose()
      }
      savedWorlds.delete(worldId)
      handle = saved.handle
      syncWorldMeta(saved.world)
      playerOrigins = new Map(saved.origins)
      playerBurstFuels = new Map(saved.burstFuels)
      pressTimes = new Map(saved.pressTimes)
      playerVisibility = new Map(saved.visibility)
      state.rounds = [...saved.rounds]
      lastScores = new Map(saved.lastScores)
      state.rockGrowth = saved.rockGrowth
      state.players.clear()
      state.ships.clear()
      state.rocks.clear()
      state.bullets.clear()
      syncState()
      return true
    },
    setPlayerVisibility(playerId, mode): void {
      playerVisibility.set(playerId, mode)
      syncState()
    },
    setPlayerOrigin(playerId, from): void {
      playerOrigins.set(playerId, from)
      const player = state.players.get(playerId)
      if (player !== undefined) player.from = from
    },
    syncState,
    dispose(): void {
      const seen = new Set<WasmGameHandle>()
      handle.dispose()
      seen.add(handle)
      for (const saved of savedWorlds.values()) {
        if (!seen.has(saved.handle)) {
          saved.handle.dispose()
          seen.add(saved.handle)
        }
      }
      savedWorlds.clear()
    },
  }

  syncState()
  return engine
}
