import {
  closenessOn,
  type GameState,
  perWorld,
  type SpatialPoint,
  type WorldId,
} from '@heygrady/hexagonoids-engine'
import type { MusicCue } from '@heygrady/tone-session'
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

type Air = Omit<Moods, 'energy'>

/** Of each world, as its light and its size are. */
const AIRS: Record<WorldId, Air> = {
  /** Cold, dark, and nothing is near. */
  ultima: { brightness: 0.35, space: 1 },
  pale: { brightness: 0.55, space: 0.8 },
  /** The red one, in the shadow of a giant. */
  brim: { brightness: 0.3, space: 0.45 },
  /** Next to the sun. */
  cinder: { brightness: 0.85, space: 0.3 },
  amber: { brightness: 0.45, space: 0.75 },
  rust: { brightness: 0.55, space: 0.4 },
  haze: { brightness: 0.6, space: 0.65 },
  home: { brightness: 0.6, space: 0.5 },
  /** Under water. */
  deep: { brightness: 0.35, space: 0.85 },
  halo: { brightness: 0.75, space: 0.8 },
  magnus: { brightness: 0.65, space: 0.9 },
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
  | 'circuit-1'
  | 'abyss-1'
  | 'crown-1'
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

/** Studio rig names in `@heygrady/tone-session/rigs`. */
export type TrackRigName = 'nightdrive' | 'grid' | 'outrun'

/** The sheet, style, rig, and tempo-glide bars for the current screen, world, and intensity. */
export interface TrackChoice {
  readonly sheet: TrackSheetName
  readonly style: TrackStyleName
  readonly rig: TrackRigName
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

const WORLD_TRACKS: Record<WorldId, BaseTrack> = {
  home: { sheet: 'nightdrive-1', style: 'nightdrive', rig: 'nightdrive' },
  rust: { sheet: 'horizon-song-1', style: 'nightdrive', rig: 'nightdrive' },
  pale: { sheet: 'midnight-1', style: 'nightdrive', rig: 'nightdrive' },
  amber: { sheet: 'midnight-1', style: 'nightdrive', rig: 'nightdrive' },
  haze: { sheet: 'neon-rain-1', style: 'nightdrive', rig: 'nightdrive' },
  ultima: { sheet: 'abyss-1', style: 'grid', rig: 'nightdrive' },
  deep: { sheet: 'abyss-1', style: 'grid', rig: 'nightdrive' },
  cinder: { sheet: 'starway-1', style: 'starlight', rig: 'nightdrive' },
  halo: { sheet: 'starway-1', style: 'starlight', rig: 'nightdrive' },
  magnus: { sheet: 'pulse-song-1', style: 'nightdrive', rig: 'nightdrive' },
  brim: { sheet: 'forge-1', style: 'darksynth', rig: 'nightdrive' },
}

const MENU_TRACK: BaseTrack = {
  sheet: 'velvet-1',
  style: 'ambient',
  rig: 'nightdrive',
}
const MAP_TRACK: BaseTrack = {
  sheet: 'orbit-1',
  style: 'starlight',
  rig: 'nightdrive',
}

export interface AimTrackOptions {
  /** Previous track context, used to make menu/map -> playing transitions punchy. */
  prevContext?: TrackContext
}

/**
 * Selects the soundtrack sheet, style, rig, and tempo glide for the active
 * screen and world. Kept rock-steady during flight: `crowdAround` only drives
 * `moods.energy` (vertical stem layering and brightness), never track/tempo
 * switches mid-flight.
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

/**
 * Map a Hexagonoids menu or planet track choice onto an infinite DJ station.
 * TODO: switch `cinder`/`halo` -> `'solar-flare'` and `brim`/`rust` -> `'forge-dark'`
 * once the next `@heygrady/tone-session` release publishes them.
 */
export function stationForTrack(track: TrackChoice): DjStationId {
  switch (track.sheet) {
    case 'velvet-1':
    case 'orbit-1':
    case 'drift-1':
    case 'abyss-1':
      return 'deep-space'
    case 'midnight-1':
    case 'neon-rain-1':
    case 'mist-1':
      return 'nightdrive-radio'
    case 'pulse-song-1':
      return 'outrun-arcade'
    case 'nightdrive-1':
    case 'horizon-song-1':
    case 'starway-1':
    case 'crown-1':
    case 'circuit-1':
    case 'forge-1':
    case 'ember-1':
      return 'tron-grid'
    default:
      return 'synthwave-fm'
  }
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

/** Intentional DJ transition style when switching between game contexts. */
export function transitionStyleForContext(
  prevContext: TrackContext | undefined,
  nextContext: TrackContext
): 'riser-drop' | 'ambient-bridge' | 'filter-wash' | undefined {
  if (prevContext === undefined || prevContext === nextContext) return undefined
  if (nextContext === 'playing') return 'riser-drop'
  if (nextContext === 'map') return 'filter-wash'
  return 'ambient-bridge'
}

/**
 * Selects a semantic `MusicCue` for the Music Director (`@heygrady/tone-session`).
 * Subtle and music-first with gentle hysteresis so waves breathe without chattering:
 * - Enter `build` at crowd >= 6, drop back to `cruise` at <= 4.
 * - Enter `peak` at crowd >= 14, drop back to `build` at <= 11.
 */
export function aimCue(
  isPlaying: boolean,
  paused: boolean,
  crowd: number,
  prevCue?: MusicCue
): MusicCue {
  if (paused) return 'breather'
  if (!isPlaying) return 'calm'
  if (prevCue === 'peak') {
    if (crowd > 11) return 'peak'
    return crowd > 4 ? 'build' : 'cruise'
  }
  if (prevCue === 'build') {
    if (crowd >= 14) return 'peak'
    return crowd > 4 ? 'build' : 'cruise'
  }
  if (crowd >= 14) return 'peak'
  if (crowd >= 6) return 'build'
  return 'cruise'
}

/** Where the music should go. `place` is where the camera is, or undefined while nobody plays. */
export function aimMoods(
  state: GameState,
  place: SpatialPoint | undefined
): Moods {
  const air = AIRS[state.world.id]
  if (place === undefined) return { ...air, energy: CALM }
  const wildness = 1 - Math.exp(-crowdAround(state, place) / CROWD)
  return { ...air, energy: ALONE + (WILD - ALONE) * wildness }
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
