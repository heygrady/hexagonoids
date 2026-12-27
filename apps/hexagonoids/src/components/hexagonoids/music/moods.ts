import {
  closenessOn,
  type GameState,
  perWorld,
  type SpatialPoint,
  type WorldId,
} from '@heygrady/hexagonoids-engine'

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

/** Style preset names in `@heygrady/tone-song`. */
export type TrackStyleName =
  | 'outrun'
  | 'ambient'
  | 'dreamwave'
  | 'darksynth'
  | 'starlight'
  | 'grid'

/** Studio rig names in `@heygrady/tone-session/rigs`. */
export type TrackRigName = 'grid' | 'outrun'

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

/** Weighted nearby objects at or above which arena combat escalates to `forge-1`. */
export const HIGH_CROWD = 12
/** Weighted nearby objects at or below which combat drops back to the world's base track. */
export const LOW_CROWD = 6

/** Smooth tempo glide between menus or across the solar map. */
export const GLIDE_TEMPO_BARS = 8
/** Punchy tempo glide when launching from menus/map into active gameplay. */
export const START_TEMPO_BARS = 2

type BaseTrack = Omit<TrackChoice, 'tempoBars'>

const WORLD_TRACKS: Record<WorldId, BaseTrack> = {
  ultima: { sheet: 'abyss-1', style: 'grid', rig: 'grid' },
  deep: { sheet: 'abyss-1', style: 'grid', rig: 'grid' },
  pale: { sheet: 'mist-1', style: 'dreamwave', rig: 'grid' },
  haze: { sheet: 'mist-1', style: 'dreamwave', rig: 'grid' },
  amber: { sheet: 'mist-1', style: 'dreamwave', rig: 'grid' },
  home: { sheet: 'circuit-1', style: 'grid', rig: 'grid' },
  rust: { sheet: 'circuit-1', style: 'grid', rig: 'grid' },
  cinder: { sheet: 'crown-1', style: 'starlight', rig: 'grid' },
  halo: { sheet: 'crown-1', style: 'starlight', rig: 'grid' },
  magnus: { sheet: 'pulse-song-1', style: 'outrun', rig: 'outrun' },
  brim: { sheet: 'forge-1', style: 'darksynth', rig: 'outrun' },
}

const MENU_TRACK: BaseTrack = {
  sheet: 'drift-1',
  style: 'ambient',
  rig: 'grid',
}
const MAP_TRACK: BaseTrack = {
  sheet: 'orbit-1',
  style: 'starlight',
  rig: 'grid',
}
const COMBAT_TRACK: BaseTrack = {
  sheet: 'forge-1',
  style: 'darksynth',
  rig: 'outrun',
}

/**
 * Hysteresis for high-crowd combat music: enters at `HIGH_CROWD` (12) and
 * exits only once the area clears down to `LOW_CROWD` (6).
 */
export function nextCombatState(inCombat: boolean, crowd: number): boolean {
  if (inCombat) return crowd > LOW_CROWD
  return crowd >= HIGH_CROWD
}

export interface AimTrackOptions {
  /** Whether the previous tick was already in escalated high-crowd combat. */
  inCombat?: boolean
  /** Previous track context, used to make menu/map -> playing transitions punchy. */
  prevContext?: TrackContext
}

/**
 * Selects the soundtrack sheet, style, and tempo glide for the active screen,
 * world, and nearby crowd.
 */
export function aimTrack(
  context: TrackContext,
  worldId: WorldId,
  crowd = 0,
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
  const escalated = nextCombatState(options.inCombat ?? false, crowd)
  const base = escalated ? COMBAT_TRACK : WORLD_TRACKS[worldId]
  return { ...base, tempoBars }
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

/** Seconds in which most of a change is done. It gets busy sooner than calm. */
const RISE = 6
const FALL = 14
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
