import {
  BULLET_LIFETIME,
  type BurstFuel,
  type CollisionType,
  type EngineHooks,
  type GameState,
  HOME,
  PLAYER_STARTING_LIVES,
  type PlayerInputs,
  Quaternion,
  Vector3,
  type World,
} from '@heygrady/hexagonoids-engine'
import { createRNG, type RNG } from '@neat-evolution/utils'

import {
  WASM_BULLET_STRIDE,
  WASM_PLAYER_STRIDE,
  WASM_ROCK_STRIDE,
  WASM_SHIP_STRIDE,
  type WasmCollisionKind,
  type WasmGameHandle,
  type WasmGameHostHooks,
  type WasmGameInput,
  WasmGameRuntime,
} from './wasmGame.js'

function collisionMeta(kind: WasmCollisionKind): {
  type: CollisionType
  aType: 'ship' | 'rock' | 'bullet'
  bType: 'ship' | 'rock' | 'bullet'
} {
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

const BURST_FUELS: readonly BurstFuel[] = ['both', 'rocks', 'ships']
const DEFAULT_PERSON_ID = 'player-1'

let cachedSimRuntime: WasmGameRuntime | null = null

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

function loadWasmBytesInNode(): Uint8Array | null {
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
      path.resolve(
        root,
        'packages/hexagonoids-environment/dist/wasm/hexagonoids_wasm.wasm'
      ),
      path.resolve(
        root,
        'target/wasm32-unknown-unknown/release/hexagonoids_wasm.wasm'
      ),
      path.resolve(root, 'apps/hexagonoids/public/wasm/hexagonoids_wasm.wasm'),
    ]
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        const raw = fs.readFileSync(candidate)
        const copy = new Uint8Array(raw.byteLength)
        copy.set(raw)
        return copy
      }
    }
  } catch {
    // Fall through to loud error below.
  }
  return null
}

/** Register a preloaded `WasmGameRuntime` for browser/worker simulation calls. */
export function setWasmSimulationRuntime(
  runtime: WasmGameRuntime | null
): void {
  cachedSimRuntime = runtime
}

/** Return the shared `WasmGameRuntime`, loading synchronously in Node/Vitest. */
export function getWasmSimulationRuntime(): WasmGameRuntime {
  if (cachedSimRuntime !== null) return cachedSimRuntime
  const bytes = loadWasmBytesInNode()
  if (bytes === null) {
    throw new Error(
      'WasmGameRuntime is not available. Run `cargo build --release -p hexagonoids-wasm --target wasm32-unknown-unknown` or call setWasmSimulationRuntime().'
    )
  }
  cachedSimRuntime = WasmGameRuntime.createSync(bytes)
  return cachedSimRuntime
}

function optNum(v: number): number | null {
  return Number.isNaN(v) ? null : v
}

function toBurstFuel(code: number): BurstFuel {
  return BURST_FUELS[code] ?? 'both'
}

export interface WasmSimulationOptions {
  seed: string
  world?: World
  personId?: string
  runtime?: WasmGameRuntime
}

export interface WasmSimulationSnapshot {
  readonly handle: WasmGameHandle
  readonly world: World
  readonly seed: string
  readonly personId: string
  readonly idToKey: ReadonlyMap<number, string>
  readonly keyToId: ReadonlyMap<string, number>
}

/**
 * Lightweight Rust/WASM-backed simulation wrapper for evaluation and headless runs.
 * Owns a `WasmGameHandle` as the single source of truth for physics and state,
 * syncing into a plain `GameState` object for read-only pilots and recorders.
 */
export class WasmSimulation {
  readonly handle: WasmGameHandle
  readonly state: GameState
  readonly rng: RNG
  private readonly seed: string
  private readonly personId: string
  private readonly idToKey = new Map<number, string>()
  private readonly keyToId = new Map<string, number>()
  private nextNumericId = 1
  private readonly lastScores = new Map<string, number>()
  private readonly pressTimes = new Map<
    string,
    {
      leftPressedAt: number | null
      rightPressedAt: number | null
      thrustPressedAt: number | null
    }
  >()
  private readonly hookBox: { active: EngineHooks | undefined }

  private constructor(
    handle: WasmGameHandle,
    world: World,
    seed: string,
    personId: string,
    hookBox: { active: EngineHooks | undefined },
    idToKey?: ReadonlyMap<number, string>,
    keyToId?: ReadonlyMap<string, number>
  ) {
    this.handle = handle
    this.seed = seed
    this.personId = personId
    this.hookBox = hookBox
    this.rng = createRNG(seed)
    this.state = {
      ships: new Map(),
      rocks: new Map(),
      bullets: new Map(),
      players: new Map(),
      now: 0,
      mode: 'arena',
      world,
      useFastThrust: true,
      rockSupply: true,
      meteredFire: false,
      opponentLives: PLAYER_STARTING_LIVES + 1,
      globeRocks: 0,
      rockGrowth: 0,
      startedAt: null,
      roundStartedAt: null,
      endedAt: null,
      rounds: [],
      nextRoundAt: null,
    }
    if (idToKey !== undefined && keyToId !== undefined) {
      for (const [k, v] of idToKey) {
        this.idToKey.set(k, v)
        if (k >= this.nextNumericId) this.nextNumericId = k + 1
      }
      for (const [k, v] of keyToId) {
        this.keyToId.set(k, v)
      }
    } else {
      this.idToKey.set(0, personId)
      this.keyToId.set(personId, 0)
    }
    this.syncState()
  }

  static create(options: WasmSimulationOptions): WasmSimulation {
    const runtime = options.runtime ?? getWasmSimulationRuntime()
    const world = options.world ?? HOME
    const personId = options.personId ?? DEFAULT_PERSON_ID
    const hookBox: { active: EngineHooks | undefined } = { active: undefined }
    const simRef: { current: WasmSimulation | undefined } = {
      current: undefined,
    }
    const hostHooks: WasmGameHostHooks = {
      isRockOnScreen: (x, y, z) => {
        const fn = hookBox.active?.isRockOnScreen
        return fn === undefined ? false : fn({ x, y, z })
      },
      getRegenerationPosition: (playerId) => {
        const fn = hookBox.active?.getRegenerationPosition
        if (fn === undefined) return undefined
        const key =
          simRef.current !== undefined
            ? simRef.current.toPlayerKey(playerId)
            : playerId === 0
              ? personId
              : `opponent-${playerId}`
        return fn(key)
      },
      verifyCollision: (kind, aId, bId) => {
        const fn = hookBox.active?.verifyCollision
        if (fn === undefined) return true
        const { type, aType, bType } = collisionMeta(kind)
        return fn(
          { id: String(aId), type: aType },
          { id: String(bId), type: bType },
          type
        )
      },
    }
    const handle = runtime.createGame({
      worldRadius: world.radius,
      stretch: world.stretch,
      seed: options.seed,
      emitDetailEvents: true,
      hooks: hostHooks,
    })
    const sim = new WasmSimulation(
      handle,
      world,
      options.seed,
      personId,
      hookBox
    )
    simRef.current = sim
    return sim
  }

  static fromSnapshot(snapshot: WasmSimulationSnapshot): WasmSimulation {
    return new WasmSimulation(
      snapshot.handle.clone(),
      snapshot.world,
      snapshot.seed,
      snapshot.personId,
      { active: undefined },
      snapshot.idToKey,
      snapshot.keyToId
    )
  }

  snapshot(): WasmSimulationSnapshot {
    return {
      handle: this.handle.clone(),
      world: this.state.world,
      seed: this.seed,
      personId: this.personId,
      idToKey: new Map(this.idToKey),
      keyToId: new Map(this.keyToId),
    }
  }

  registerPlayerKey(key: string): number {
    const existing = this.keyToId.get(key)
    if (existing !== undefined) return existing
    const id = this.nextNumericId++
    this.keyToId.set(key, id)
    this.idToKey.set(id, key)
    return id
  }

  toPlayerNum(key: string): number | undefined {
    const existing = this.keyToId.get(key)
    if (existing !== undefined) return existing
    if (key.startsWith('opponent-')) {
      const n = Number(key.slice('opponent-'.length))
      if (Number.isInteger(n) && n >= 1) {
        this.keyToId.set(key, n)
        this.idToKey.set(n, key)
        if (n >= this.nextNumericId) this.nextNumericId = n + 1
        return n
      }
    }
    return undefined
  }

  toPlayerKey(id: number): string {
    const existing = this.idToKey.get(id)
    if (existing !== undefined) return existing
    const key = id === 0 ? this.personId : `opponent-${id}`
    this.idToKey.set(id, key)
    this.keyToId.set(key, id)
    if (id >= this.nextNumericId) this.nextNumericId = id + 1
    return key
  }

  startArena(opponents: number, globeRocks?: number): void {
    this.handle.startArena(opponents, globeRocks ?? 42)
    this.syncState()
  }

  startPlayer(playerKey: string): void {
    const pid = this.registerPlayerKey(playerKey)
    this.handle.startPlayer(pid)
    this.syncState()
  }

  killPlayer(playerKey: string): void {
    const pid = this.toPlayerNum(playerKey)
    if (pid === undefined) return
    this.handle.killPlayer(pid)
    this.syncState()
  }

  removePlayer(playerKey: string): void {
    const pid = this.toPlayerNum(playerKey)
    if (pid === undefined) return
    this.handle.removePlayer(pid)
    this.syncState()
  }

  setPlayerLives(playerKey: string, lives: number): void {
    const pid = this.toPlayerNum(playerKey)
    if (pid === undefined) return
    this.handle.setPlayerLives(pid, lives)
    this.syncState()
  }

  setPlayerBurstFuel(playerKey: string, fuel: BurstFuel): void {
    const pid = this.toPlayerNum(playerKey)
    if (pid === undefined) return
    const code = fuel === 'rocks' ? 1 : fuel === 'ships' ? 2 : 0
    this.handle.setPlayerBurstFuel(pid, code)
    this.syncState()
  }

  setShipVelocity(shipId: string, vx: number, vy: number, vz: number): void {
    const sid = Number(shipId)
    if (!Number.isFinite(sid)) return
    this.handle.setShipVelocity(sid, vx, vy, vz)
    this.syncState()
  }

  setShipYaw(shipId: string, yaw: number): void {
    const sid = Number(shipId)
    if (!Number.isFinite(sid)) return
    this.handle.setShipYaw(sid, yaw)
    this.syncState()
  }

  clearBullets(): void {
    this.handle.clearBullets()
    this.syncState()
  }

  spawnRockAt(
    point: { x: number; y: number; z: number },
    size: 0 | 1 | 2,
    angularVelocity = { x: 0, y: 0, z: 0 }
  ): string {
    const id = this.handle.spawnRockAt(
      point.x,
      point.y,
      point.z,
      angularVelocity.x,
      angularVelocity.y,
      angularVelocity.z,
      size
    )
    this.syncState()
    return String(id)
  }

  tick(inputs: PlayerInputs, dtMs: number, hooks?: EngineHooks): void {
    const wasmInputs: WasmGameInput[] = []
    const now = this.state.now
    for (const [key, inp] of Object.entries(inputs)) {
      const pid = this.toPlayerNum(key)
      if (pid === undefined) continue
      let p = this.pressTimes.get(key)
      if (p === undefined) {
        p = { leftPressedAt: null, rightPressedAt: null, thrustPressedAt: null }
        this.pressTimes.set(key, p)
      }
      if (inp.left && p.leftPressedAt === null) p.leftPressedAt = now
      else if (!inp.left) p.leftPressedAt = null
      if (inp.right && p.rightPressedAt === null) p.rightPressedAt = now
      else if (!inp.right) p.rightPressedAt = null
      if (inp.thrust && p.thrustPressedAt === null) p.thrustPressedAt = now
      else if (!inp.thrust) p.thrustPressedAt = null
      wasmInputs.push({
        playerId: pid,
        left: inp.left,
        right: inp.right,
        thrust: inp.thrust,
        fire: inp.fire,
      })
    }
    for (const [key, p] of this.pressTimes) {
      if (!(key in inputs)) {
        p.leftPressedAt = null
        p.rightPressedAt = null
        p.thrustPressedAt = null
      }
    }

    this.hookBox.active = hooks
    try {
      this.handle.step(wasmInputs, dtMs)
    } finally {
      this.hookBox.active = undefined
    }
    const events = this.handle.readEvents()
    const shipOwners =
      hooks?.onCollision !== undefined && events.length > 0
        ? new Map([...this.state.ships].map(([id, s]) => [id, s.playerId]))
        : undefined
    const bulletOwners =
      hooks?.onCollision !== undefined && events.length > 0
        ? new Map([...this.state.bullets].map(([id, b]) => [id, b.playerId]))
        : undefined
    const rockSnapshots =
      hooks?.onCollision !== undefined && events.length > 0
        ? new Map([...this.state.rocks].map(([id, r]) => [id, { ...r }]))
        : undefined
    this.syncState()

    if (hooks === undefined || events.length === 0) return
    const orderedEvents = [
      ...events.filter(
        (ev) =>
          ev.type === 'shipRockCollisionDetail' ||
          ev.type === 'bulletShipCollisionDetail' ||
          ev.type === 'bulletRockCollision' ||
          ev.type === 'shipShipCollision'
      ),
      ...events.filter(
        (ev) =>
          ev.type !== 'shipRockCollisionDetail' &&
          ev.type !== 'bulletShipCollisionDetail' &&
          ev.type !== 'bulletRockCollision' &&
          ev.type !== 'shipShipCollision'
      ),
    ]
    for (const ev of orderedEvents) {
      switch (ev.type) {
        case 'scoreChanged': {
          const key = this.toPlayerKey(ev.playerId)
          const gained = ev.points
          const total = this.state.players.get(key)?.score ?? gained
          hooks.onScoreChanged?.(key, total, gained)
          break
        }
        case 'playerDied':
          hooks.onPlayerDied?.(this.toPlayerKey(ev.playerId))
          break
        case 'playerRegenerated':
          hooks.onPlayerRegenerated?.(this.toPlayerKey(ev.playerId))
          break
        case 'shipRockCollisionDetail': {
          const shipId = String(ev.shipId)
          const owner = shipOwners?.get(shipId)
          if (owner !== undefined && !this.state.ships.has(shipId)) {
            this.state.ships.set(shipId, {
              id: shipId,
              playerId: owner,
              orientation: new Quaternion(
                ev.shipQx,
                ev.shipQy,
                ev.shipQz,
                ev.shipQw
              ),
              x: ev.shipX,
              y: ev.shipY,
              z: ev.shipZ,
              angularVelocity: new Vector3(0, 0, 0),
              yaw: ev.shipYaw,
              alive: false,
              firedAt: null,
            })
          }
          hooks.onCollision?.(
            { id: shipId, type: 'ship' },
            { id: String(ev.rockId), type: 'rock' },
            'ship-rock'
          )
          if (owner !== undefined && !this.state.ships.get(shipId)?.alive) {
            this.state.ships.delete(shipId)
          }
          break
        }
        case 'bulletShipCollisionDetail': {
          const bulletId = String(ev.bulletId)
          const bOwner = bulletOwners?.get(bulletId)
          const addedBullet =
            bOwner !== undefined && !this.state.bullets.has(bulletId)
          if (addedBullet && bOwner !== undefined) {
            this.state.bullets.set(bulletId, {
              id: bulletId,
              playerId: bOwner,
              orientation: new Quaternion(0, 0, 0, 1),
              x: ev.bulletX,
              y: ev.bulletY,
              z: ev.bulletZ,
              angularVelocity: new Vector3(0, 0, 0),
              firedAt: null,
              isFromAfar: false,
            })
          }
          const shipId = String(ev.shipId)
          const owner = shipOwners?.get(shipId)
          if (owner !== undefined && !this.state.ships.has(shipId)) {
            this.state.ships.set(shipId, {
              id: shipId,
              playerId: owner,
              orientation: new Quaternion(
                ev.shipQx,
                ev.shipQy,
                ev.shipQz,
                ev.shipQw
              ),
              x: ev.shipX,
              y: ev.shipY,
              z: ev.shipZ,
              angularVelocity: new Vector3(0, 0, 0),
              yaw: ev.shipYaw,
              alive: false,
              firedAt: null,
            })
          }
          hooks.onCollision?.(
            { id: bulletId, type: 'bullet' },
            { id: shipId, type: 'ship' },
            'bullet-ship'
          )
          if (addedBullet) this.state.bullets.delete(bulletId)
          if (owner !== undefined && !this.state.ships.get(shipId)?.alive) {
            this.state.ships.delete(shipId)
          }
          break
        }
        case 'bulletRockCollision': {
          const bulletId = String(ev.bulletId)
          const bOwner = bulletOwners?.get(bulletId)
          const addedBullet =
            bOwner !== undefined && !this.state.bullets.has(bulletId)
          if (addedBullet && bOwner !== undefined) {
            this.state.bullets.set(bulletId, {
              id: bulletId,
              playerId: bOwner,
              orientation: new Quaternion(0, 0, 0, 1),
              x: ev.bulletX,
              y: ev.bulletY,
              z: ev.bulletZ,
              angularVelocity: new Vector3(0, 0, 0),
              firedAt: null,
              isFromAfar: false,
            })
          }
          const rockId = String(ev.rockId)
          const prevRock = rockSnapshots?.get(rockId)
          const addedRock =
            prevRock !== undefined && !this.state.rocks.has(rockId)
          if (addedRock && prevRock !== undefined) {
            this.state.rocks.set(rockId, prevRock)
          }
          hooks.onCollision?.(
            { id: bulletId, type: 'bullet' },
            { id: rockId, type: 'rock' },
            'bullet-rock'
          )
          if (addedBullet) this.state.bullets.delete(bulletId)
          if (addedRock) this.state.rocks.delete(rockId)
          break
        }
        case 'shipShipCollision': {
          const shipAId = String(ev.shipAId)
          const ownerA = shipOwners?.get(shipAId)
          const addedA = ownerA !== undefined && !this.state.ships.has(shipAId)
          if (addedA && ownerA !== undefined) {
            this.state.ships.set(shipAId, {
              id: shipAId,
              playerId: ownerA,
              orientation: new Quaternion(
                ev.shipAQx,
                ev.shipAQy,
                ev.shipAQz,
                ev.shipAQw
              ),
              x: ev.shipAX,
              y: ev.shipAY,
              z: ev.shipAZ,
              angularVelocity: new Vector3(0, 0, 0),
              yaw: ev.shipAYaw,
              alive: false,
              firedAt: null,
            })
          }
          const shipBId = String(ev.shipBId)
          const ownerB = shipOwners?.get(shipBId)
          const addedB = ownerB !== undefined && !this.state.ships.has(shipBId)
          if (addedB && ownerB !== undefined) {
            this.state.ships.set(shipBId, {
              id: shipBId,
              playerId: ownerB,
              orientation: new Quaternion(
                ev.shipBQx,
                ev.shipBQy,
                ev.shipBQz,
                ev.shipBQw
              ),
              x: ev.shipBX,
              y: ev.shipBY,
              z: ev.shipBZ,
              angularVelocity: new Vector3(0, 0, 0),
              yaw: ev.shipBYaw,
              alive: false,
              firedAt: null,
            })
          }
          hooks.onCollision?.(
            { id: shipAId, type: 'ship' },
            { id: shipBId, type: 'ship' },
            'ship-ship'
          )
          if (addedA) this.state.ships.delete(shipAId)
          if (addedB) this.state.ships.delete(shipBId)
          break
        }
        case 'gameOver':
          hooks.onGameOver?.(this.toPlayerKey(ev.playerId))
          break
        case 'shipRockCollision':
        case 'shipBulletCollision':
          break
      }
    }
  }

  landShots(dtMs: number, hooks?: EngineHooks): void {
    for (let time = 0; time <= BULLET_LIFETIME; time += dtMs) {
      this.tick({}, dtMs, hooks)
    }
  }

  syncState(): void {
    const { state, handle } = this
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

    const playersView = handle.getPlayersView()
    const seenPlayers = new Set<string>()
    for (let i = 0; i < header.playerCount; i++) {
      const b = i * WASM_PLAYER_STRIDE
      const id = this.toPlayerKey(playersView[b] ?? 0)
      seenPlayers.add(id)
      const opponent = (playersView[b + 1] ?? 0) !== 0
      const alive = (playersView[b + 2] ?? 0) !== 0
      const score = playersView[b + 3] ?? 0
      const roundPoints = playersView[b + 4] ?? 0
      const lives = playersView[b + 5] ?? 0
      const burst = playersView[b + 6] ?? 1
      const burstShots = playersView[b + 7] ?? 0
      const fireWait = playersView[b + 8] ?? 0
      const burstFuel = toBurstFuel(playersView[b + 9] ?? 0)
      const rawShipId = playersView[b + 10] ?? Number.NaN
      const shipId = Number.isNaN(rawShipId) ? null : String(rawShipId)
      const startedAt = optNum(playersView[b + 11] ?? Number.NaN)
      const diedAt = optNum(playersView[b + 12] ?? Number.NaN)
      const regeneratedAt = optNum(playersView[b + 13] ?? Number.NaN)

      const existing = state.players.get(id)
      if (existing !== undefined) {
        existing.opponent = opponent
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
        const press = this.pressTimes.get(id)
        existing.leftPressedAt = press?.leftPressedAt ?? null
        existing.rightPressedAt = press?.rightPressedAt ?? null
        existing.thrustPressedAt = press?.thrustPressedAt ?? null
      } else {
        const press = this.pressTimes.get(id)
        state.players.set(id, {
          id,
          opponent,
          from: state.world.id,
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
      this.lastScores.set(id, score)
    }
    for (const key of state.players.keys()) {
      if (!seenPlayers.has(key)) state.players.delete(key)
    }

    if (header.roundsLen === 0) {
      if (prevRoundsLen > 0) state.rounds = []
    } else if (header.roundsLen > prevRoundsLen) {
      const roundScores = [...state.players.values()].map((p) => ({
        playerId: p.id,
        score: p.score,
        made: p.roundPoints,
      }))
      while (state.rounds.length < header.roundsLen) {
        state.rounds = [...state.rounds, roundScores]
      }
    }

    const shipsView = handle.getShipsView()
    const seenShips = new Set<string>()
    for (let i = 0; i < header.shipCount; i++) {
      const b = i * WASM_SHIP_STRIDE
      const id = String(shipsView[b] ?? 0)
      seenShips.add(id)
      const playerId = this.toPlayerKey(shipsView[b + 1] ?? 0)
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

    const bulletsView = handle.getBulletsView()
    const seenBullets = new Set<string>()
    for (let i = 0; i < header.bulletCount; i++) {
      const b = i * WASM_BULLET_STRIDE
      const id = String(bulletsView[b] ?? 0)
      seenBullets.add(id)
      const playerId = this.toPlayerKey(bulletsView[b + 1] ?? 0)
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

  dispose(): void {
    this.handle.dispose()
  }
}
