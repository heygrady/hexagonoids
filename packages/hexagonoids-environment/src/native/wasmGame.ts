interface WasmMemory {
  readonly buffer: ArrayBuffer
}

interface WasmInstance {
  readonly exports: Record<string, unknown>
}

type WasmModule = object

interface WasmImports {
  env: {
    host_is_rock_on_screen(
      handle: number,
      x: number,
      y: number,
      z: number
    ): number
    host_get_regen_pos(handle: number, playerId: number, outPtr: number): number
    host_verify_collision(
      handle: number,
      kind: number,
      aId: number,
      bId: number
    ): number
  }
}

interface WasmRuntime {
  Module: new (bytes: Uint8Array | ArrayBuffer) => WasmModule
  Instance: new (mod: WasmModule, imports?: WasmImports) => WasmInstance
  instantiate(
    source: Uint8Array | ArrayBuffer | WasmModule,
    imports?: WasmImports
  ): Promise<WasmInstance | { instance: WasmInstance }>
}

function getWebAssembly(): WasmRuntime {
  return (globalThis as unknown as { WebAssembly: WasmRuntime }).WebAssembly
}

interface WasmGameExports {
  memory: WasmMemory
  wasm_alloc(len: number, align: number): number
  wasm_dealloc(ptr: number, len: number, align: number): void
  game_create(
    worldRadius: number,
    stretch: number,
    seedPtr: number,
    seedLen: number,
    flags: number
  ): number
  game_destroy(h: number): void
  game_start_arena(h: number, opponents: number, rocks: number): void
  game_start_overseer(h: number, globeRocks: number, opponents: number): void
  game_set_opponents(h: number, count: number): void
  game_start_player(h: number, playerId: number): void
  game_destroy_ship(h: number, shipId: number): void
  game_start_next_round(
    h: number,
    playerId: number,
    x: number,
    y: number,
    z: number
  ): void
  game_start_next_game(
    h: number,
    playerId: number,
    x: number,
    y: number,
    z: number
  ): void
  game_start_with_countdown(h: number, playerId: number): void
  game_set_metered_fire(h: number, enabled: number): void
  game_set_opponent_lives(h: number, lives: number): void
  game_set_rock_supply(h: number, enabled: number): void
  game_set_globe_rocks(h: number, rocks: number): void
  game_reseed(h: number, seedPtr: number, seedLen: number): void
  game_has_next_round(h: number): number
  game_points_of(h: number, playerId: number): number
  game_step(h: number, inputsPtr: number, inputsLen: number, dtMs: number): void
  game_header_ptr(h: number): number
  game_ships_ptr(h: number): number
  game_rocks_ptr(h: number): number
  game_bullets_ptr(h: number): number
  game_players_ptr(h: number): number
  game_events_ptr(h: number): number
  game_clone(h: number): number
  game_spawn_rock_at(
    h: number,
    x: number,
    y: number,
    z: number,
    avx: number,
    avy: number,
    avz: number,
    size: number
  ): number
  game_spawn_ship_at(
    h: number,
    playerId: number,
    x: number,
    y: number,
    z: number,
    qx: number,
    qy: number,
    qz: number,
    qw: number,
    avx: number,
    avy: number,
    avz: number
  ): number
  game_spawn_bullet_at(
    h: number,
    playerId: number,
    x: number,
    y: number,
    z: number,
    qx: number,
    qy: number,
    qz: number,
    qw: number,
    avx: number,
    avy: number,
    avz: number
  ): number
  game_clear_rocks(h: number): void
  game_clear_entities(h: number): void
  game_ensure_player(h: number, playerId: number, isOpponent: number): void
  game_remove_player(h: number, playerId: number): void
  game_set_player_score(h: number, playerId: number, score: number): void
  game_set_player_lives(h: number, playerId: number, lives: number): void
  game_set_player_burst_fuel(h: number, playerId: number, fuel: number): void
  game_clear_player_regen(h: number, playerId: number): void
  game_set_ship_velocity(
    h: number,
    shipId: number,
    avx: number,
    avy: number,
    avz: number
  ): void
  game_set_ship_yaw(h: number, shipId: number, yaw: number): void
  game_clear_bullets(h: number): void
  game_kill_player(h: number, playerId: number): void
  game_filter_rocks_near(
    h: number,
    x: number,
    y: number,
    z: number,
    minDot: number
  ): void
  game_set_mode(h: number, mode: number): void
}

export const WASM_GAME_FLAG_ROCK_ON_SCREEN = 1 << 0
export const WASM_GAME_FLAG_GET_REGEN_POS = 1 << 1
export const WASM_GAME_FLAG_VERIFY_COLLISION = 1 << 2
export const WASM_GAME_FLAG_DETAIL_EVENTS = 1 << 3

export const WASM_HEADER_LEN = 16
export const WASM_SHIP_STRIDE = 14
export const WASM_ROCK_STRIDE = 13
export const WASM_BULLET_STRIDE = 14
export const WASM_PLAYER_STRIDE = 15
export const WASM_EVENT_STRIDE = 20

export const enum WasmEventTag {
  ScoreChanged = 0,
  PlayerDied = 1,
  PlayerRegenerated = 2,
  ShipRockCollision = 3,
  ShipBulletCollision = 4,
  BulletRockCollision = 5,
  ShipRockCollisionDetail = 6,
  BulletShipCollisionDetail = 7,
  ShipShipCollision = 8,
  GameOver = 9,
}

export const enum WasmCollisionKind {
  BulletRock = 0,
  ShipRock = 1,
  BulletShip = 2,
  ShipShip = 3,
}

export interface WasmGameInput {
  playerId: number
  left?: boolean
  right?: boolean
  thrust?: boolean
  fire?: boolean
}

export interface WasmGameHostHooks {
  isRockOnScreen?: (x: number, y: number, z: number) => boolean
  getRegenerationPosition?: (
    playerId: number
  ) => { x: number; y: number; z: number } | undefined
  verifyCollision?: (
    kind: WasmCollisionKind,
    aId: number,
    bId: number
  ) => boolean
}

export interface WasmGameOptions {
  worldRadius: number
  stretch?: number
  seed: string
  emitDetailEvents?: boolean
  hooks?: WasmGameHostHooks
}

export interface WasmGameHeader {
  now: number
  mode: 'arena' | 'overseer'
  startedAt: number | null
  roundStartedAt: number | null
  endedAt: number | null
  nextRoundAt: number | null
  roundsLen: number
  shipCount: number
  rockCount: number
  bulletCount: number
  playerCount: number
  eventCount: number
  meteredFire: boolean
  opponentLives: number
  globeRocks: number
  rockSupply: boolean
}

export type WasmGameEvent =
  | { type: 'scoreChanged'; playerId: number; points: number }
  | { type: 'playerDied'; playerId: number }
  | { type: 'playerRegenerated'; playerId: number }
  | { type: 'shipRockCollision'; shipId: number }
  | { type: 'shipBulletCollision'; shipId: number }
  | {
      type: 'bulletRockCollision'
      bulletId: number
      rockId: number
      rockSize: number
      bulletX: number
      bulletY: number
      bulletZ: number
      rockX: number
      rockY: number
      rockZ: number
      rockQx: number
      rockQy: number
      rockQz: number
      rockQw: number
    }
  | {
      type: 'shipRockCollisionDetail'
      shipId: number
      rockId: number
      rockSize: number
      shipX: number
      shipY: number
      shipZ: number
      shipQx: number
      shipQy: number
      shipQz: number
      shipQw: number
      shipYaw: number
      rockX: number
      rockY: number
      rockZ: number
      rockQx: number
      rockQy: number
      rockQz: number
      rockQw: number
    }
  | {
      type: 'bulletShipCollisionDetail'
      bulletId: number
      shipId: number
      bulletX: number
      bulletY: number
      bulletZ: number
      shipX: number
      shipY: number
      shipZ: number
      shipQx: number
      shipQy: number
      shipQz: number
      shipQw: number
      shipYaw: number
    }
  | {
      type: 'shipShipCollision'
      shipAId: number
      shipBId: number
      shipAX: number
      shipAY: number
      shipAZ: number
      shipAQx: number
      shipAQy: number
      shipAQz: number
      shipAQw: number
      shipAYaw: number
      shipBX: number
      shipBY: number
      shipBZ: number
      shipBQx: number
      shipBQy: number
      shipBQz: number
      shipBQw: number
      shipBYaw: number
    }
  | { type: 'gameOver'; playerId: number }

const textEncoder = new TextEncoder()

function optNum(v: number): number | null {
  return Number.isNaN(v) ? null : v
}

export class WasmGameRuntime {
  private readonly wasm: WasmGameExports
  private readonly hooksByHandle = new Map<number, WasmGameHostHooks>()

  private constructor(wasm: WasmGameExports) {
    this.wasm = wasm
  }

  private static makeImports(runtimeRef: {
    current: WasmGameRuntime | null
  }): WasmImports {
    return {
      env: {
        host_is_rock_on_screen: (handle, x, y, z) => {
          const hook =
            runtimeRef.current?.hooksByHandle.get(handle)?.isRockOnScreen
          if (hook === undefined) return 0
          return hook(x, y, z) ? 1 : 0
        },
        host_get_regen_pos: (handle, playerId, outPtr) => {
          const rt = runtimeRef.current
          const hook = rt?.hooksByHandle.get(handle)?.getRegenerationPosition
          if (rt === null || rt === undefined || hook === undefined) return 0
          const pos = hook(playerId)
          if (pos === undefined) return 0
          const view = new Float64Array(rt.wasm.memory.buffer, outPtr, 3)
          view[0] = pos.x
          view[1] = pos.y
          view[2] = pos.z
          return 1
        },
        host_verify_collision: (handle, kind, aId, bId) => {
          const hook =
            runtimeRef.current?.hooksByHandle.get(handle)?.verifyCollision
          if (hook === undefined) return 1
          return hook(kind as WasmCollisionKind, aId, bId) ? 1 : 0
        },
      },
    }
  }

  static createSync(
    source: Uint8Array | ArrayBuffer | WasmModule
  ): WasmGameRuntime {
    const WA = getWebAssembly()
    const mod =
      source instanceof Uint8Array || source instanceof ArrayBuffer
        ? new WA.Module(source)
        : source
    const ref: { current: WasmGameRuntime | null } = { current: null }
    const instance = new WA.Instance(mod, WasmGameRuntime.makeImports(ref))
    const rt = new WasmGameRuntime(
      instance.exports as unknown as WasmGameExports
    )
    ref.current = rt
    return rt
  }

  static async create(
    source: Uint8Array | ArrayBuffer | WasmModule
  ): Promise<WasmGameRuntime> {
    const WA = getWebAssembly()
    const ref: { current: WasmGameRuntime | null } = { current: null }
    const res = await WA.instantiate(source, WasmGameRuntime.makeImports(ref))
    const instance = 'instance' in res ? res.instance : res
    const rt = new WasmGameRuntime(
      instance.exports as unknown as WasmGameExports
    )
    ref.current = rt
    return rt
  }

  createGame(options: WasmGameOptions): WasmGameHandle {
    let flags = 0
    if (options.emitDetailEvents) flags |= WASM_GAME_FLAG_DETAIL_EVENTS
    const hooks = options.hooks
    if (hooks?.isRockOnScreen !== undefined) {
      flags |= WASM_GAME_FLAG_ROCK_ON_SCREEN
    }
    if (hooks?.getRegenerationPosition !== undefined) {
      flags |= WASM_GAME_FLAG_GET_REGEN_POS
    }
    if (hooks?.verifyCollision !== undefined) {
      flags |= WASM_GAME_FLAG_VERIFY_COLLISION
    }
    const seedBytes = textEncoder.encode(options.seed)
    const seedPtr = this.wasm.wasm_alloc(Math.max(1, seedBytes.length), 1)
    let handle = 0
    try {
      if (seedBytes.length > 0) {
        new Uint8Array(this.wasm.memory.buffer, seedPtr, seedBytes.length).set(
          seedBytes
        )
      }
      handle = this.wasm.game_create(
        options.worldRadius,
        options.stretch ?? -1,
        seedPtr,
        seedBytes.length,
        flags
      )
    } finally {
      this.wasm.wasm_dealloc(seedPtr, Math.max(1, seedBytes.length), 1)
    }
    if (hooks !== undefined) {
      this.hooksByHandle.set(handle, hooks)
    }
    return new WasmGameHandle(this.wasm, handle, () => {
      this.hooksByHandle.delete(handle)
    })
  }
}

export class WasmGameHandle {
  private readonly wasm: WasmGameExports
  private readonly handle: number
  private readonly onDispose: () => void
  private disposed = false

  constructor(wasm: WasmGameExports, handle: number, onDispose: () => void) {
    this.wasm = wasm
    this.handle = handle
    this.onDispose = onDispose
  }

  get id(): number {
    return this.handle
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.onDispose()
    this.wasm.game_destroy(this.handle)
  }

  startArena(opponents: number, rocks: number): void {
    this.wasm.game_start_arena(this.handle, opponents, rocks)
  }

  startOverseer(globeRocks: number, opponents: number): void {
    this.wasm.game_start_overseer(this.handle, globeRocks, opponents)
  }

  setOpponents(count: number): void {
    this.wasm.game_set_opponents(this.handle, count)
  }

  startPlayer(playerId: number): void {
    this.wasm.game_start_player(this.handle, playerId)
  }

  destroyShip(shipId: number): void {
    this.wasm.game_destroy_ship(this.handle, shipId)
  }

  startNextRound(
    playerId: number,
    place: { x: number; y: number; z: number }
  ): void {
    this.wasm.game_start_next_round(
      this.handle,
      playerId,
      place.x,
      place.y,
      place.z
    )
  }

  startNextGame(
    playerId: number,
    place: { x: number; y: number; z: number }
  ): void {
    this.wasm.game_start_next_game(
      this.handle,
      playerId,
      place.x,
      place.y,
      place.z
    )
  }

  startWithCountdown(playerId: number): void {
    this.wasm.game_start_with_countdown(this.handle, playerId)
  }

  setMeteredFire(enabled: boolean): void {
    this.wasm.game_set_metered_fire(this.handle, enabled ? 1 : 0)
  }

  setOpponentLives(lives: number): void {
    this.wasm.game_set_opponent_lives(this.handle, lives)
  }

  setRockSupply(enabled: boolean): void {
    this.wasm.game_set_rock_supply(this.handle, enabled ? 1 : 0)
  }

  setGlobeRocks(rocks: number): void {
    this.wasm.game_set_globe_rocks(this.handle, rocks)
  }

  reseed(seed: string): void {
    const seedBytes = textEncoder.encode(seed)
    const seedPtr = this.wasm.wasm_alloc(Math.max(1, seedBytes.length), 1)
    try {
      if (seedBytes.length > 0) {
        new Uint8Array(this.wasm.memory.buffer, seedPtr, seedBytes.length).set(
          seedBytes
        )
      }
      this.wasm.game_reseed(this.handle, seedPtr, seedBytes.length)
    } finally {
      this.wasm.wasm_dealloc(seedPtr, Math.max(1, seedBytes.length), 1)
    }
  }

  hasNextRound(): boolean {
    return this.wasm.game_has_next_round(this.handle) !== 0
  }

  pointsOf(playerId: number): number {
    return this.wasm.game_points_of(this.handle, playerId)
  }

  clone(): WasmGameHandle {
    const clonedHandle = this.wasm.game_clone(this.handle)
    if (clonedHandle === 0xffffffff) {
      throw new Error('WasmGameHandle.clone: invalid source handle')
    }
    return new WasmGameHandle(this.wasm, clonedHandle, () => {})
  }

  spawnRockAt(
    x: number,
    y: number,
    z: number,
    avx: number,
    avy: number,
    avz: number,
    size: 0 | 1 | 2
  ): number {
    return this.wasm.game_spawn_rock_at(
      this.handle,
      x,
      y,
      z,
      avx,
      avy,
      avz,
      size
    )
  }

  spawnShipAt(
    playerId: number,
    x: number,
    y: number,
    z: number,
    qx: number,
    qy: number,
    qz: number,
    qw: number,
    avx: number,
    avy: number,
    avz: number
  ): number {
    return this.wasm.game_spawn_ship_at(
      this.handle,
      playerId,
      x,
      y,
      z,
      qx,
      qy,
      qz,
      qw,
      avx,
      avy,
      avz
    )
  }

  spawnBulletAt(
    playerId: number,
    x: number,
    y: number,
    z: number,
    qx: number,
    qy: number,
    qz: number,
    qw: number,
    avx: number,
    avy: number,
    avz: number
  ): number {
    return this.wasm.game_spawn_bullet_at(
      this.handle,
      playerId,
      x,
      y,
      z,
      qx,
      qy,
      qz,
      qw,
      avx,
      avy,
      avz
    )
  }

  clearRocks(): void {
    this.wasm.game_clear_rocks(this.handle)
  }

  clearEntities(): void {
    this.wasm.game_clear_entities(this.handle)
  }

  ensurePlayer(playerId: number, isOpponent: boolean): void {
    this.wasm.game_ensure_player(this.handle, playerId, isOpponent ? 1 : 0)
  }

  removePlayer(playerId: number): void {
    this.wasm.game_remove_player(this.handle, playerId)
  }

  setPlayerScore(playerId: number, score: number): void {
    this.wasm.game_set_player_score(this.handle, playerId, score)
  }

  setPlayerLives(playerId: number, lives: number): void {
    this.wasm.game_set_player_lives(this.handle, playerId, lives)
  }

  setPlayerBurstFuel(playerId: number, fuel: number): void {
    this.wasm.game_set_player_burst_fuel(this.handle, playerId, fuel)
  }

  clearPlayerRegen(playerId: number): void {
    this.wasm.game_clear_player_regen(this.handle, playerId)
  }

  setShipVelocity(shipId: number, avx: number, avy: number, avz: number): void {
    this.wasm.game_set_ship_velocity(this.handle, shipId, avx, avy, avz)
  }

  setShipYaw(shipId: number, yaw: number): void {
    this.wasm.game_set_ship_yaw(this.handle, shipId, yaw)
  }

  clearBullets(): void {
    this.wasm.game_clear_bullets(this.handle)
  }

  killPlayer(playerId: number): void {
    this.wasm.game_kill_player(this.handle, playerId)
  }

  filterRocksNear(x: number, y: number, z: number, minDot: number): void {
    this.wasm.game_filter_rocks_near(this.handle, x, y, z, minDot)
  }

  setMode(mode: 'arena' | 'overseer'): void {
    this.wasm.game_set_mode(this.handle, mode === 'overseer' ? 1 : 0)
  }

  step(inputs: readonly WasmGameInput[], dtMs: number): void {
    if (inputs.length === 0) {
      this.wasm.game_step(this.handle, 0, 0, dtMs)
      return
    }
    const byteLen = inputs.length * 8
    const ptr = this.wasm.wasm_alloc(byteLen, 4)
    try {
      const view = new Uint32Array(
        this.wasm.memory.buffer,
        ptr,
        inputs.length * 2
      )
      for (let i = 0; i < inputs.length; i++) {
        const inp = inputs[i]
        if (inp === undefined) continue
        const mask =
          (inp.left ? 1 : 0) |
          (inp.right ? 2 : 0) |
          (inp.thrust ? 4 : 0) |
          (inp.fire ? 8 : 0)
        view[i * 2] = inp.playerId
        view[i * 2 + 1] = mask
      }
      this.wasm.game_step(this.handle, ptr, inputs.length, dtMs)
    } finally {
      this.wasm.wasm_dealloc(ptr, byteLen, 4)
    }
  }

  /** Fresh Float64Array view over the header buffer (safe across WASM memory growth). */
  getHeaderView(): Float64Array {
    return new Float64Array(
      this.wasm.memory.buffer,
      this.wasm.game_header_ptr(this.handle),
      WASM_HEADER_LEN
    )
  }

  getHeader(): WasmGameHeader {
    const h = this.getHeaderView()
    return {
      now: h[0] ?? 0,
      mode: (h[1] ?? 0) === 1 ? 'overseer' : 'arena',
      startedAt: optNum(h[2] ?? Number.NaN),
      roundStartedAt: optNum(h[3] ?? Number.NaN),
      endedAt: optNum(h[4] ?? Number.NaN),
      nextRoundAt: optNum(h[5] ?? Number.NaN),
      roundsLen: h[6] ?? 0,
      shipCount: h[7] ?? 0,
      rockCount: h[8] ?? 0,
      bulletCount: h[9] ?? 0,
      playerCount: h[10] ?? 0,
      eventCount: h[11] ?? 0,
      meteredFire: (h[12] ?? 0) !== 0,
      opponentLives: h[13] ?? 4,
      globeRocks: h[14] ?? 0,
      rockSupply: (h[15] ?? 0) !== 0,
    }
  }

  /** Fresh zero-copy Float64Array view over ships (stride = WASM_SHIP_STRIDE). */
  getShipsView(): Float64Array {
    const count = this.getHeaderView()[7] ?? 0
    return new Float64Array(
      this.wasm.memory.buffer,
      this.wasm.game_ships_ptr(this.handle),
      count * WASM_SHIP_STRIDE
    )
  }

  /** Fresh zero-copy Float64Array view over rocks (stride = WASM_ROCK_STRIDE). */
  getRocksView(): Float64Array {
    const count = this.getHeaderView()[8] ?? 0
    return new Float64Array(
      this.wasm.memory.buffer,
      this.wasm.game_rocks_ptr(this.handle),
      count * WASM_ROCK_STRIDE
    )
  }

  /** Fresh zero-copy Float64Array view over bullets (stride = WASM_BULLET_STRIDE). */
  getBulletsView(): Float64Array {
    const count = this.getHeaderView()[9] ?? 0
    return new Float64Array(
      this.wasm.memory.buffer,
      this.wasm.game_bullets_ptr(this.handle),
      count * WASM_BULLET_STRIDE
    )
  }

  /** Fresh zero-copy Float64Array view over players (stride = WASM_PLAYER_STRIDE). */
  getPlayersView(): Float64Array {
    const count = this.getHeaderView()[10] ?? 0
    return new Float64Array(
      this.wasm.memory.buffer,
      this.wasm.game_players_ptr(this.handle),
      count * WASM_PLAYER_STRIDE
    )
  }

  /** Fresh zero-copy Float64Array view over events (stride = WASM_EVENT_STRIDE). */
  getEventsView(): Float64Array {
    const count = this.getHeaderView()[11] ?? 0
    return new Float64Array(
      this.wasm.memory.buffer,
      this.wasm.game_events_ptr(this.handle),
      count * WASM_EVENT_STRIDE
    )
  }

  readEvents(): WasmGameEvent[] {
    const view = this.getEventsView()
    const count = Math.floor(view.length / WASM_EVENT_STRIDE)
    const out: WasmGameEvent[] = []
    for (let i = 0; i < count; i++) {
      const b = i * WASM_EVENT_STRIDE
      const tag = view[b] ?? -1
      switch (tag) {
        case WasmEventTag.ScoreChanged:
          out.push({
            type: 'scoreChanged',
            playerId: view[b + 1] ?? 0,
            points: view[b + 2] ?? 0,
          })
          break
        case WasmEventTag.PlayerDied:
          out.push({
            type: 'playerDied',
            playerId: view[b + 1] ?? 0,
          })
          break
        case WasmEventTag.PlayerRegenerated:
          out.push({
            type: 'playerRegenerated',
            playerId: view[b + 1] ?? 0,
          })
          break
        case WasmEventTag.ShipRockCollision:
          out.push({
            type: 'shipRockCollision',
            shipId: view[b + 1] ?? 0,
          })
          break
        case WasmEventTag.ShipBulletCollision:
          out.push({
            type: 'shipBulletCollision',
            shipId: view[b + 1] ?? 0,
          })
          break
        case WasmEventTag.BulletRockCollision:
          out.push({
            type: 'bulletRockCollision',
            bulletId: view[b + 1] ?? 0,
            rockId: view[b + 2] ?? 0,
            rockSize: view[b + 3] ?? 0,
            bulletX: view[b + 4] ?? 0,
            bulletY: view[b + 5] ?? 0,
            bulletZ: view[b + 6] ?? 0,
            rockX: view[b + 7] ?? 0,
            rockY: view[b + 8] ?? 0,
            rockZ: view[b + 9] ?? 0,
            rockQx: view[b + 10] ?? 0,
            rockQy: view[b + 11] ?? 0,
            rockQz: view[b + 12] ?? 0,
            rockQw: view[b + 13] ?? 1,
          })
          break
        case WasmEventTag.ShipRockCollisionDetail:
          out.push({
            type: 'shipRockCollisionDetail',
            shipId: view[b + 1] ?? 0,
            rockId: view[b + 2] ?? 0,
            rockSize: view[b + 3] ?? 0,
            shipX: view[b + 4] ?? 0,
            shipY: view[b + 5] ?? 0,
            shipZ: view[b + 6] ?? 0,
            shipQx: view[b + 7] ?? 0,
            shipQy: view[b + 8] ?? 0,
            shipQz: view[b + 9] ?? 0,
            shipQw: view[b + 10] ?? 1,
            shipYaw: view[b + 11] ?? 0,
            rockX: view[b + 12] ?? 0,
            rockY: view[b + 13] ?? 0,
            rockZ: view[b + 14] ?? 0,
            rockQx: view[b + 15] ?? 0,
            rockQy: view[b + 16] ?? 0,
            rockQz: view[b + 17] ?? 0,
            rockQw: view[b + 18] ?? 1,
          })
          break
        case WasmEventTag.BulletShipCollisionDetail:
          out.push({
            type: 'bulletShipCollisionDetail',
            bulletId: view[b + 1] ?? 0,
            shipId: view[b + 2] ?? 0,
            bulletX: view[b + 3] ?? 0,
            bulletY: view[b + 4] ?? 0,
            bulletZ: view[b + 5] ?? 0,
            shipX: view[b + 6] ?? 0,
            shipY: view[b + 7] ?? 0,
            shipZ: view[b + 8] ?? 0,
            shipQx: view[b + 9] ?? 0,
            shipQy: view[b + 10] ?? 0,
            shipQz: view[b + 11] ?? 0,
            shipQw: view[b + 12] ?? 1,
            shipYaw: view[b + 13] ?? 0,
          })
          break
        case WasmEventTag.ShipShipCollision:
          out.push({
            type: 'shipShipCollision',
            shipAId: view[b + 1] ?? 0,
            shipBId: view[b + 2] ?? 0,
            shipAX: view[b + 3] ?? 0,
            shipAY: view[b + 4] ?? 0,
            shipAZ: view[b + 5] ?? 0,
            shipAQx: view[b + 6] ?? 0,
            shipAQy: view[b + 7] ?? 0,
            shipAQz: view[b + 8] ?? 0,
            shipAQw: view[b + 9] ?? 1,
            shipAYaw: view[b + 10] ?? 0,
            shipBX: view[b + 11] ?? 0,
            shipBY: view[b + 12] ?? 0,
            shipBZ: view[b + 13] ?? 0,
            shipBQx: view[b + 14] ?? 0,
            shipBQy: view[b + 15] ?? 0,
            shipBQz: view[b + 16] ?? 0,
            shipBQw: view[b + 17] ?? 1,
            shipBYaw: view[b + 18] ?? 0,
          })
          break
        case WasmEventTag.GameOver:
          out.push({
            type: 'gameOver',
            playerId: view[b + 1] ?? 0,
          })
          break
      }
    }
    return out
  }
}
