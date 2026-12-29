import {
  closenessOn,
  type GameState,
  perWorld,
  type SpatialPoint,
  type WorldId,
} from '@heygrady/hexagonoids-engine'
import type { DjStationId } from '@heygrady/tone-session/dj'

/** What the music can feel, each from 0 to 1. */
export interface Moods {
  /** How busy it is. */
  readonly energy: number
  /** How bright it sounds. */
  readonly brightness: number
  /** How large the room is. */
  readonly space: number
}

export type Air = Omit<Moods, 'energy'>

/** The 7 synthwave DJ stations used across the Hexagonoids universe. */
export const SYNTHWAVE_STATIONS = [
  'synthwave-fm',
  'nightdrive-radio',
  'tron-grid',
  'outrun-arcade',
  'deep-space',
  'solar-flare',
  'forge-dark',
] as const satisfies readonly DjStationId[]

export type SynthwaveStationId = (typeof SYNTHWAVE_STATIONS)[number]

/** Of each world, as its light and its size are. */
export const AIRS: Readonly<Record<WorldId, Air>> = {
  /** Iconic balanced homeworld. */
  home: { brightness: 0.62, space: 0.52 },
  /** Cool misty moonlit drive. */
  pale: { brightness: 0.5, space: 0.84 },
  /** Warm golden dusk drive. */
  amber: { brightness: 0.68, space: 0.6 },
  /** Neon cyber haze, crisp arps. */
  haze: { brightness: 0.6, space: 0.72 },
  /** Driving dusty desert highway. */
  rust: { brightness: 0.64, space: 0.36 },
  /** Soaring heroic wide-horizon speed. */
  magnus: { brightness: 0.76, space: 0.88 },
  /** Scorching dry sun-side blaze. */
  cinder: { brightness: 0.88, space: 0.28 },
  /** Crystalline wide-ring shimmer. */
  halo: { brightness: 0.74, space: 0.86 },
  /** Cold vast outer-edge void. */
  ultima: { brightness: 0.3, space: 1 },
  /** Submerged hypnotic sonar pulse. */
  deep: { brightness: 0.32, space: 0.88 },
  /** Red volcanic darksynth titan. */
  brim: { brightness: 0.28, space: 0.44 },
}

/** Deterministic prime-spaced seed salt per planet so worlds sharing a station open on distinct harmonic/timbral seeds. */
const PLANET_SEED_SALTS: Readonly<Record<WorldId, number>> = {
  home: 101,
  pale: 211,
  amber: 307,
  haze: 401,
  rust: 503,
  magnus: 607,
  cinder: 709,
  halo: 811,
  ultima: 907,
  deep: 1009,
  brim: 1103,
}

const MENU_SEED_SALT = 17
const MAP_SEED_SALT = 53

/** Deterministic seed offset for a planet, keeping shared-station worlds harmonically distinct. */
export function planetSeedSalt(worldId: WorldId): number {
  return PLANET_SEED_SALTS[worldId]
}

/** Energy in the menus, on the map and behind a result. */
const CALM = 0.25
/** In a game with nothing around, */
const ALONE = 0.4
/** and with everything around. */
const WILD = 1
/** With so much around, it is about two thirds of the way from one to the other. */
const CROWD = 7
/** A ship is worth so many rocks. */
const SHIP = 2
/** Subtle brightness lift from real combat energy on top of a planet's base atmosphere. */
const COMBAT_BRIGHTNESS_BOOST = 0.08

/** What is nearer than 24 degrees of Home is near. The screen ends between 17 and 29 degrees away. */
const nearOn = perWorld((world) => closenessOn(world, (24 * Math.PI) / 180))

/** Song sheet names in `@heygrady/tone-song/outrun`. */
export type TrackSheetName =
  | 'drift-1'
  | 'orbit-1'
  | 'mist-1'
  | 'pulse-song-1'
  | 'ember-1'
  | 'forge-1'
  | 'abyss-1'
  | 'nightdrive-1'
  | 'midnight-1'
  | 'neon-rain-1'
  | 'starway-1'
  | 'horizon-song-1'
  | 'velvet-1'

/** Style preset names in `@heygrady/tone-song`. */
export type TrackStyleName =
  | 'outrun'
  | 'ambient'
  | 'dreamwave'
  | 'darksynth'
  | 'starlight'
  | 'grid'
  | 'nightdrive'

/** The station, sheet, style, deterministic seed salt, and tempo-glide bars for the current screen and world. */
export interface TrackChoice {
  readonly station: SynthwaveStationId
  readonly sheet: TrackSheetName
  readonly style: TrackStyleName
  /** Deterministic seed offset distinguishing worlds and contexts that share a station. */
  readonly seedSalt: number
  /** Bars over which tempo glides during a transition (`2` for game start, `8` for smooth glides). */
  readonly tempoBars: number
}

/** Where the player currently is, for choosing the active soundtrack sheet. */
export type TrackContext = 'menu' | 'setup' | 'map' | 'playing'

/** Smooth tempo glide between menus or across the solar map. */
export const GLIDE_TEMPO_BARS = 8
/** Punchy tempo glide when launching from menus/map into active gameplay. */
export const START_TEMPO_BARS = 2

type BaseTrack = Omit<TrackChoice, 'tempoBars'>

const WORLD_TRACKS: Readonly<Record<WorldId, BaseTrack>> = {
  home: {
    station: 'synthwave-fm',
    sheet: 'nightdrive-1',
    style: 'nightdrive',
    seedSalt: PLANET_SEED_SALTS.home,
  },
  pale: {
    station: 'nightdrive-radio',
    sheet: 'mist-1',
    style: 'dreamwave',
    seedSalt: PLANET_SEED_SALTS.pale,
  },
  amber: {
    station: 'nightdrive-radio',
    sheet: 'midnight-1',
    style: 'nightdrive',
    seedSalt: PLANET_SEED_SALTS.amber,
  },
  haze: {
    station: 'tron-grid',
    sheet: 'neon-rain-1',
    style: 'grid',
    seedSalt: PLANET_SEED_SALTS.haze,
  },
  rust: {
    station: 'outrun-arcade',
    sheet: 'horizon-song-1',
    style: 'outrun',
    seedSalt: PLANET_SEED_SALTS.rust,
  },
  magnus: {
    station: 'outrun-arcade',
    sheet: 'pulse-song-1',
    style: 'outrun',
    seedSalt: PLANET_SEED_SALTS.magnus,
  },
  cinder: {
    station: 'solar-flare',
    sheet: 'ember-1',
    style: 'starlight',
    seedSalt: PLANET_SEED_SALTS.cinder,
  },
  halo: {
    station: 'solar-flare',
    sheet: 'starway-1',
    style: 'starlight',
    seedSalt: PLANET_SEED_SALTS.halo,
  },
  ultima: {
    station: 'deep-space',
    sheet: 'drift-1',
    style: 'ambient',
    seedSalt: PLANET_SEED_SALTS.ultima,
  },
  deep: {
    station: 'tron-grid',
    sheet: 'abyss-1',
    style: 'grid',
    seedSalt: PLANET_SEED_SALTS.deep,
  },
  brim: {
    station: 'forge-dark',
    sheet: 'forge-1',
    style: 'darksynth',
    seedSalt: PLANET_SEED_SALTS.brim,
  },
}

const MENU_TRACK: BaseTrack = {
  station: 'deep-space',
  sheet: 'velvet-1',
  style: 'ambient',
  seedSalt: MENU_SEED_SALT,
}

const MAP_TRACK: BaseTrack = {
  station: 'synthwave-fm',
  sheet: 'orbit-1',
  style: 'starlight',
  seedSalt: MAP_SEED_SALT,
}

export interface AimTrackOptions {
  /** Previous track context, used to make menu/map -> playing transitions punchy. */
  prevContext?: TrackContext
}

/**
 * Selects the soundtrack station, sheet, style, seed salt, and tempo glide for the active
 * screen and world. Kept rock-steady during flight: `crowdAround` and `perilAround` drive
 * vertical cues and atmosphere, never mid-flight track switches.
 */
export function aimTrack(
  context: TrackContext,
  worldId: WorldId,
  options: AimTrackOptions = {}
): TrackChoice {
  const starting =
    context === 'playing' &&
    options.prevContext !== undefined &&
    options.prevContext !== 'playing'
  const tempoBars = starting ? START_TEMPO_BARS : GLIDE_TEMPO_BARS

  if (context === 'menu') return { ...MENU_TRACK, tempoBars }
  if (context === 'map' || context === 'setup') {
    return { ...MAP_TRACK, tempoBars }
  }
  return { ...WORLD_TRACKS[worldId], tempoBars }
}

/** Map a Hexagonoids menu or planet track choice onto its synthwave DJ station. */
export function stationForTrack(track: TrackChoice): SynthwaveStationId {
  return track.station
}

/** How much is going on around a place. The ship right there is the player's, and does not count. */
export function crowdAround(state: GameState, place: SpatialPoint): number {
  const near = nearOn(state.world)
  const isNear = ({ x, y, z }: SpatialPoint) =>
    x * place.x + y * place.y + z * place.z > near
  let rocks = 0
  for (const rock of state.rocks.values()) if (isNear(rock)) rocks++
  let ships = 0
  for (const ship of state.ships.values()) if (isNear(ship)) ships++
  return rocks + SHIP * Math.max(0, ships - 1)
}

/**
 * Live gameplay peril (`0..1`) grounded in real `GameState` telemetry for driving
 * the Music Director's `tension` cue:
 * - Human player on last life (`lives === 0`) or recently destroyed (`!alive`)
 * - Alive opponent ships pursuing nearby
 * - Incoming hostile bullets nearby
 * - Heavy nearby rock crowding
 */
export function perilAround(state: GameState, place: SpatialPoint): number {
  const near = nearOn(state.world)
  const isNear = ({ x, y, z }: SpatialPoint) =>
    x * place.x + y * place.y + z * place.z > near

  let humanPlayerId: string | undefined
  let lifePeril = 0
  for (const player of state.players.values()) {
    if (!player.opponent) {
      humanPlayerId = player.id
      if (!player.alive) {
        lifePeril = 0.45
      } else if (player.lives <= 0) {
        lifePeril = 0.55
      } else if (player.lives === 1) {
        lifePeril = 0.25
      }
      break
    }
  }

  let nearbyOpponents = 0
  for (const ship of state.ships.values()) {
    if (!ship.alive || !isNear(ship)) continue
    const owner = state.players.get(ship.playerId)
    if (owner?.opponent === true) {
      nearbyOpponents++
    }
  }

  let nearbyHostileBullets = 0
  for (const bullet of state.bullets.values()) {
    if (bullet.isFromAfar || !isNear(bullet)) continue
    if (humanPlayerId === undefined || bullet.playerId !== humanPlayerId) {
      nearbyHostileBullets++
    }
  }

  let nearbyRocks = 0
  for (const rock of state.rocks.values()) {
    if (isNear(rock)) nearbyRocks++
  }

  const shipPeril = nearbyOpponents * 0.25
  const bulletPeril = Math.min(0.24, nearbyHostileBullets * 0.08)
  const swarmPeril = nearbyRocks >= 8 ? 0.15 : 0

  return Math.min(1, lifePeril + shipPeril + bulletPeril + swarmPeril)
}

/** Intentional DJ transition style when switching between game contexts or travelling between planets. */
export function transitionStyleForContext(
  prevContext: TrackContext | undefined,
  nextContext: TrackContext,
  worldChanged = false
): 'riser-drop' | 'ambient-bridge' | 'filter-wash' | undefined {
  if (prevContext === undefined) return undefined
  if (prevContext !== nextContext) {
    if (nextContext === 'playing') return 'riser-drop'
    if (nextContext === 'map') return 'filter-wash'
    return 'ambient-bridge'
  }
  if (worldChanged) return 'filter-wash'
  return undefined
}

/** Where the music should go. `place` is where the camera is, or undefined while nobody plays. */
export function aimMoods(
  state: GameState,
  place: SpatialPoint | undefined
): Moods {
  const air = AIRS[state.world.id]
  if (place === undefined) return { ...air, energy: CALM }
  const wildness = 1 - Math.exp(-crowdAround(state, place) / CROWD)
  return {
    energy: ALONE + (WILD - ALONE) * wildness,
    brightness: Math.min(
      1,
      air.brightness + COMBAT_BRIGHTNESS_BOOST * wildness
    ),
    space: air.space,
  }
}

/** Seconds in which most of a change is done. It breathes like a film score: slower to rise and even slower to fall. */
const RISE = 10
const FALL = 18
/** The way from one world to another. */
const TRAVEL = 8

const approach = (from: number, to: number, seconds: number, time: number) =>
  to + (from - to) * Math.exp(-seconds / time)

/** The moods some seconds later, on their way to others. They never jump. */
export function moveMoods(from: Moods, to: Moods, seconds: number): Moods {
  return {
    energy: approach(
      from.energy,
      to.energy,
      seconds,
      to.energy > from.energy ? RISE : FALL
    ),
    brightness: approach(from.brightness, to.brightness, seconds, TRAVEL),
    space: approach(from.space, to.space, seconds, TRAVEL),
  }
}
