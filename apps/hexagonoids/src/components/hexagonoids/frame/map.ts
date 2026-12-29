/**
 * The map: all worlds on their orbits. It is one step further away than the whole globe, in the same scene and through the same
 * camera. So the way there and back is a flight, and no new screen.
 *
 * Everything is drawn around the globe of the game, wherever that is on the map. Here is where the camera is on its way, and what
 * else there is to see. The camera of the game goes on under it, and comes back at the end of the flight.
 */

import {
  Quaternion,
  Vector3,
  type World,
  type WorldId,
  WORLDS,
  worldOf,
} from '@heygrady/hexagonoids-engine'

import {
  CELL_VISITED_OPACITY,
  ROCK_LARGE_SCALE,
  SHIP_SCALE,
  SPOTLIGHT_HEIGHT,
} from '../constants'
import {
  type CameraPlace,
  FIELD_OF_VIEW,
  globeDistance,
  MAP_ROTATION,
  MAP_BRIGHTNESS,
  mapDistance,
  lampBetween,
  mapLampOver,
  nudgeAt,
} from '../render/camera'
import {
  addCircle,
  addColoredInstanceAt,
  type ColoredInstances,
  createColoredInstances,
  type Lists,
} from '../render/instances'
import { BALL_OPACITY, colorOfLatitude, forThings } from '../render/lamps'
import type { MapStand } from '../render/mapScene'
import {
  ALL_BODIES,
  type BodyId,
  clockNow,
  goesRound,
  HALO_RINGS,
  isBare,
  lightedAs,
  orbitOf,
  placeOf,
  radiusOf,
  SUN_RADIUS,
  turnOf,
  WORLD_ORDER,
} from '../worlds/solarSystem'
import { type LightColor, WORLD_LIGHTS } from '../worlds/worldLights'
import {
  addBody,
  addSun,
  type BodyPlace,
  createSkyTest,
  inverse,
  lightGround,
  reachOf,
  SKY_SIZE,
  spreadOf,
} from './bodies'
import { type Cells, createCells } from './cells'
import { BELOW_CAMERA, HALF_SCREEN, hudAt } from './hud'
import { createPen, lineOn } from './lines'
import { type Gliding, glide } from './motion'
import { tiltAt, type View } from './view'

/** The camera looks a little past the chosen world, towards the middle of the map. This is the share of the way there. */
const PULL = 0.12
const MIDDLE = new Vector3(-122, 0, 0)

/** How stiff the springs are that carry the camera. It is there in about a second. */
const STIFFNESS = 5

/** The flight is over when so little of it is left. */
const ARRIVED = 0.0005

/** The name of a world: how large, and how far below. Both are shares of half of the screen's height. */
const NAME_SIZE = 0.1
const NAME_GAP = 0.1
/** The same when it is beside a moon, and about how wide it is with the words below it. */
const NAME_ASIDE = 0.05
const NAME_WIDTH = 0.45
/** How long it takes to fade, when it changes to another side of a moon. */
const NAME_MS = 400
/** The words below it: how large next to the name, and how far below, in their own size. */
const NOTE_SIZE = 0.5
const NOTE_GAP = 1.9
/** An orbit goes so much further towards the camera for each step down on the screen. */
const DOWN = 1.75
/** Halo's rings hang so far down, in its radii. */
const RINGS_BELOW = 1.75

/** The cells of the game's world go out much faster than that, and light up again when the camera comes back. */
const GLOW_STIFFNESS = 16
/** Less light than this in the cells cannot be seen. */
const DARK = 0.01

/**
 * On the way to the map, the bodies go from the sky of the game to their real places. They are there after this part of the flight, before the
 * lamps can go to another world.
 */
const SKY_UNTIL = 0.6
/** In the sky the same lamps are this strong. So nothing there is as bright as the game. */
const SKY_LAMP = 1.8
const SKY_POLES = 1.2
/** The lamp is more over the camera there than on the side of the sun, so that one sees little of the night. */
const SKY_NIGHT = 0.5
const SKY_OPACITY = 0.5
/** In the sky, a body that looks smaller than this (the sine of the angle) could be taken for a shot. It is not there. */
const SMALLEST = 0.003
const SKY_SUN = 0.75
const SKY_RINGS = 0.45
/** The space between two of Halo's rings, but for the gap, is filled with this share of their light. */
const RING_BANDS = [
  { from: 0, to: 1, light: 0.12 },
  { from: 1, to: 2, light: 0.2 },
  { from: 3, to: 4, light: 0.16 },
] as const

/** Ships and rocks shrink away in the first part of the flight. From further away they would only flicker. */
const THINGS_UNTIL = 0.3

/** Ambient distant rocks and ships orbiting every playable world on the map. */
/** Ambient rock and ship scales on the solar-system map, anchored to real engine shape scales. */
const AMBIENT_ROCK_SCALE = ROCK_LARGE_SCALE * 1.6
const AMBIENT_SHIP_SCALE = SHIP_SCALE * 2.2
const AMBIENT_ROCK_SPEED = 0.22
const AMBIENT_SHIP_SPEED = 0.45
const GOLDEN_ANGLE = 2.399963229728653
/** Lift distant map cell triangles slightly above each globe surface to prevent z-fighting. */
const AMBIENT_CELL_LIFT = 1.003
/** Scratch capacity for collecting one world's ambient lit cell triangles before transforming. */
const AMBIENT_CELL_SCRATCH = 4096
/** Opacity of lit cells under ambient rocks and ships on the map so every world stays clearly readable. */
const AMBIENT_CELL_OPACITY = Math.min(1, CELL_VISITED_OPACITY * 1.6)
const DEGREES = 180 / Math.PI

/** Per-planet and per-latitude readable colour for ambient map rocks and ships. */
function thingColorAt(id: WorldId, localY: number): LightColor {
  const degrees = Math.asin(Math.max(-1, Math.min(1, localY))) * DEGREES
  return forThings(colorOfLatitude(WORLD_LIGHTS[id], degrees)).color
}

const ALWAYS_DRAWN = () => true
const FULL_STRENGTH = () => 1

/** Copy lit cell triangles from planet-local space into scene space with planet tint and opacity. */
function copyCellsAt(
  target: ColoredInstances,
  source: ColoredInstances,
  at: BodyPlace,
  [red, green, blue]: LightColor,
  strength: number
): void {
  const { x: qx, y: qy, z: qz, w: qw } = at.turn
  const xx = 1 - 2 * (qy * qy + qz * qz)
  const xy = 2 * (qx * qy + qw * qz)
  const xz = 2 * (qx * qz - qw * qy)
  const yx = 2 * (qx * qy - qw * qz)
  const yy = 1 - 2 * (qx * qx + qz * qz)
  const yz = 2 * (qy * qz + qw * qx)
  const zx = 2 * (qx * qz + qw * qy)
  const zy = 2 * (qy * qz - qw * qx)
  const zz = 1 - 2 * (qx * qx + qy * qy)
  const s = at.scale * AMBIENT_CELL_LIFT
  const { x: px, y: py, z: pz } = at.place
  const sm = source.matrices
  const sc = source.colors
  const tm = target.matrices
  const tc = target.colors
  const room = tm.length / 16
  for (let i = 0; i < source.count && target.count < room; i++) {
    const so = i * 16
    const to = target.count * 16
    // Rotate columns 0 (edge x), 1 (normal), 2 (edge z), and 3 (centre) from local to scene space.
    for (let col = 0; col < 16; col += 4) {
      const vx = sm[so + col] ?? 0
      const vy = sm[so + col + 1] ?? 0
      const vz = sm[so + col + 2] ?? 0
      const factor = col === 4 ? 1 : s
      tm[to + col] = (xx * vx + yx * vy + zx * vz) * factor
      tm[to + col + 1] = (xy * vx + yy * vy + zy * vz) * factor
      tm[to + col + 2] = (xz * vx + yz * vy + zz * vz) * factor
      tm[to + col + 3] = 0
    }
    tm[to + 12] = (tm[to + 12] ?? 0) + px
    tm[to + 13] = (tm[to + 13] ?? 0) + py
    tm[to + 14] = (tm[to + 14] ?? 0) + pz
    tm[to + 15] = 1
    const co = target.count * 4
    tc[co] = red
    tc[co + 1] = green
    tc[co + 2] = blue
    tc[co + 3] = (sc[i * 4 + 3] ?? 0) * strength
    target.count++
  }
}

/** Unit local position of a point at (0, 1, 0) rotated by `q`. */
const localUpOf = (q: Quaternion) => ({
  x: 2 * (q.x * q.y - q.w * q.z),
  y: 1 - 2 * (q.x * q.x + q.z * q.z),
  z: 2 * (q.y * q.z + q.w * q.x),
})

/** How strong the lines are, and that of the chosen world. */
const FAINT = 0.55
const STRONG = 0.9
/** The orbit of a bare body, where one cannot go. */
const FAINTEST = 0.3
/** No line or name is darker than this. */
const READABLE = 0.5
/** An orbit begins and ends so far from its world, in the radii of that. */
const ORBIT_GAP = 1.4
/** It is brightest at its world, and on the other side of the sun this share of the light is gone. */
const ORBIT_FADE = 0.75

const HERE: BodyPlace = {
  place: Vector3.Zero(),
  turn: Quaternion.Identity(),
  scale: 1,
}

export interface WorldMap {
  /** Whether the camera is on the map, or on its way there. */
  readonly isOpen: boolean
  /** Whether any of the map can be seen, also on the way back. */
  readonly isShown: boolean
  /** The world that the camera goes to. Without the map it is that of the game. */
  readonly chosen: World
  /**
   * The world that has the real lamps, and with them the real globe. It is the chosen one, as soon as the cells of the game's world are
   * dark. The others only look as if a lamp shone on them.
   */
  readonly lit: World
  /** Where that world is in the scene, and its lamp. Undefined while there is no map to see. */
  stand(): MapStand | undefined
  /** How large ships and rocks are drawn, from 0 to 1. */
  readonly things: number
  /** How much light is left in the cells of the game's world. It stands still while the camera is at another one. */
  readonly glow: number
  /** Go to this world, wherever it is. */
  goTo(world: WorldId): void
  /** A few words below the name of the chosen world. */
  note: string
  /** Go to the next world: 1 is away from the sun, and -1 towards it. Past the last one there is nothing. */
  step(by: 1 | -1): void
  /** Bring the camera closer to its goal. Without motion it is there at once. */
  move(milliseconds: number, glides: boolean): void
  /** The place of that world that its lamp is over, in that world's own space. */
  lampOver(): Vector3
  /** The camera for the picture. */
  camera(): CameraPlace
  /**
   * The same camera, as if it looked at the middle of the game's globe. That says which side of the globe it sees.
   */
  overGlobe(): Pick<View, 'rotation' | 'distance'>
  /** Add the other bodies, in the sky or on the map. On the map also the orbits and the name of the chosen world. */
  fill(lists: Lists): void
}

const still = (value = 0): Gliding => ({ value, speed: 0 })
const clamp = (value: number) => Math.max(0, Math.min(1, value))

/** The shortest turn from one way to another. Both have a length of 1, and they are not opposite. */
function turnTo(from: Vector3, to: Vector3): Quaternion {
  const { x, y, z } = Vector3.Cross(from, to)
  return new Quaternion(x, y, z, 1 + Vector3.Dot(from, to)).normalize()
}

function between(
  a: Quaternion,
  b: Quaternion,
  share: number,
  side?: number
): Quaternion {
  const dot = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w
  const sign = side ?? (dot < 0 ? -1 : 1)
  const angle = Math.acos(Math.max(-1, Math.min(1, dot * sign)))
  const sine = Math.sin(angle)
  const near = sine < 1e-6
  const from = near ? 1 - share : Math.sin((1 - share) * angle) / sine
  const to = (near ? share : Math.sin(share * angle) / sine) * sign
  return new Quaternion(
    a.x * from + b.x * to,
    a.y * from + b.y * to,
    a.z * from + b.z * to,
    a.w * from + b.w * to
  ).normalize()
}

/** Half of the one pole's light and half of the other's, as bright as the screen can show it. */
function lightOf(id: BodyId): LightColor {
  const { north, south } = WORLD_LIGHTS[lightedAs(id)]
  const mix = north.map((part, i) => part + (south[i] ?? 0))
  const most = Math.max(...mix)
  const [red = 1, green = 1, blue = 1] = mix.map((part) => part / most)
  const brightness = 0.21 * red + 0.72 * green + 0.07 * blue
  // A deep blue is hard to read, so it takes a little white.
  const white = clamp((READABLE - brightness) / (1 - brightness))
  const lighter = (part: number) => part + (1 - part) * white
  return [lighter(red), lighter(green), lighter(blue)]
}

function paint(
  { colors }: ColoredInstances,
  from: number,
  to: number,
  [red, green, blue]: LightColor
) {
  for (let i = from; i < to; i++) {
    colors[i * 4] = red
    colors[i * 4 + 1] = green
    colors[i * 4 + 2] = blue
  }
}

/** Half of the screen's height, at a distance of 1. */
const slope = Math.tan(FIELD_OF_VIEW / 2)

const LIGHTS = Object.fromEntries(
  ALL_BODIES.map((id) => [id, lightOf(id)])
) as Record<BodyId, LightColor>

/** Everything about a body that the map needs. */
const spotOf = (id: BodyId) => {
  const place = placeOf(id)
  return {
    place,
    turn: turnOf(id),
    get focus() {
      return place.scale(1 - PULL).addInPlace(MIDDLE.scale(PULL))
    },
    orbit: orbitOf(id),
    light: LIGHTS[id],
    /** How far down it goes on the screen, with all that belongs to it. */
    below: radiusOf(id) * (id === 'halo' ? RINGS_BELOW : 1),
  }
}

export function createMap(view: View): WorldMap {
  let chosen = view.world
  let note = ''
  let nameSide: 'below' | 'left' | 'right' = 'below'
  /** Goes down to 0 and up again when the name changes to another side of a moon. */
  let nameShare = 1
  /** How far the camera is on its way from the game to the map. */
  const share = still()
  /** What it looks at, in the space of the map. */
  const focus = { x: still(), y: still(), z: still() }
  const height = still(Math.log(mapDistance(chosen)))
  const glow = still(1)
  /** The world of the game, and where it was in the last picture. */
  let last = { id: view.world.id, place: placeOf(view.world.id) }
  /** The chosen world on the map, so the camera rides smoothly along with its orbit. */
  let lastChosen: { id: WorldId; focus: Vector3 } | undefined
  /** Lit cell state for each playable world's ambient orbiting rocks and ships. */
  const ambientCells = new Map<WorldId, Cells>()
  const ambientScratch = createColoredInstances(AMBIENT_CELL_SCRATCH)
  const cellsOf = (id: WorldId): Cells => {
    const known = ambientCells.get(id)
    if (known !== undefined) return known
    const created = createCells(worldOf(id))
    ambientCells.set(id, created)
    return created
  }

  const isOpen = () => view.zoom === 'map'
  const isShown = () => share.value > 0
  const lit = () => (glow.value > DARK ? view.world : chosen)
  const focusNow = () =>
    new Vector3(focus.x.value, focus.y.value, focus.z.value)
  const lookAt = ({ x, y, z }: Vector3) => {
    Object.assign(focus.x, still(x))
    Object.assign(focus.y, still(y))
    Object.assign(focus.z, still(z))
  }

  /** From the space of the map to the scene, which is that of the game's world. */
  const toScene = (point: Vector3) => {
    const { place, turn } = spotOf(view.world.id)
    return point.subtract(place).applyRotationQuaternion(inverse(turn))
  }
  const turned = (turn: Quaternion) =>
    inverse(spotOf(view.world.id).turn).multiply(turn)

  /** How much is left of the sky of the game. */
  const sky = () => {
    const left = clamp(1 - share.value / SKY_UNTIL)
    return left * left * (3 - 2 * left)
  }
  /** Where a point of the map is, for the camera at a place in the scene. */
  const placeIn = (eye: Vector3, point: Vector3, turn: Quaternion) => {
    const far = sky()
    const spread = 1 + (spreadOf(view.world, eye.length()) - 1) * far
    const place = toScene(point).scaleInPlace(spread).addInPlace(eye.scale(far))
    const scale = spread * (1 - (1 - SKY_SIZE) * far)
    return { place, turn: turned(turn), scale }
  }
  const eyeOf = ({ rotation, distance, focus }: CameraPlace) =>
    new Vector3(0, distance, 0)
      .applyRotationQuaternion(rotation)
      .addInPlace(Object.assign(Vector3.Zero(), focus))

  const placement = (id: BodyId): BodyPlace =>
    id === view.world.id
      ? HERE
      : placeIn(eyeOf(camera()), spotOf(id).place, spotOf(id).turn)

  /** Keeps the quaternion slerp hemisphere steady while the map transition is active. */
  let turnSide = 0
  const camera = (): CameraPlace => {
    const { rotation, distance } = view
    const tilt = tiltAt(view)
    if (!isShown()) {
      turnSide = 0
      return { rotation, distance, tilt }
    }
    const goal = turned(MAP_ROTATION)
    if (turnSide === 0) {
      const dot =
        rotation.x * goal.x +
        rotation.y * goal.y +
        rotation.z * goal.z +
        rotation.w * goal.w
      turnSide = dot < 0 ? -1 : 1
    }
    const far = share.value
    const distanceNow = Math.exp(
      Math.log(distance) * (1 - far) + height.value * far
    )
    return {
      rotation: between(rotation, goal, far, turnSide),
      distance: distanceNow,
      tilt: tiltAt({ ...view, distance: distanceNow }),
      focus: toScene(focusNow()),
    }
  }

  /** How strong the lamp over a world is. */
  const lampOnMap = () => 1 + (MAP_BRIGHTNESS - 1) * share.value

  const stand = (): MapStand | undefined => {
    if (!isShown()) return undefined
    const { width, height } = view
    const { distance, rotation } = camera()
    const world = lit()
    const { place, turn } = placement(world.id)
    const over = Vector3.Up().applyRotationQuaternion(rotation)
    const goal = mapLampOver(spotOf(world.id).place).applyRotationQuaternion(
      turned(Quaternion.Identity())
    )
    const far = share.value
    const most = globeDistance(world, width / height)
    const lamp = over
      .scale(1 - far)
      .addInPlace(goal.scale(far))
      .normalize()
      .scale(Math.min(distance, most) + SPOTLIGHT_HEIGHT)
    return { place, turn, lamp, brightness: lampOnMap() }
  }

  /** How near the camera is to a world, from 0 to 1. */
  const nearness = (id: WorldId) =>
    clamp(1 - focusNow().subtract(spotOf(id).focus).length() / 12)

  /** A moon that is behind its planet has its name beside it, away from the planet. Below the moon it would be on that. */
  const bestSide = () => {
    const { angle } = orbitOf(chosen.id)
    if (!goesRound(chosen.id) || Math.sin(angle) <= 0) return 'below'
    return Math.cos(angle) > 0 ? 'right' : 'left'
  }
  const placeName = () => {
    nameSide = bestSide()
    nameShare = 1
  }
  const choose = (world: World) => {
    chosen = world
    placeName()
  }

  const writeName = (list: ColoredInstances, place: CameraPlace) => {
    const { name } = WORLDS[chosen.id]
    const strength = nearness(chosen.id) * share.value ** 4 * nameShare
    if (strength < 0.01) return
    const hud = hudAt(place)
    // Where the world is on the screen, in the units of the hud.
    const back = inverse(hud.turned)
    const eye = eyeOf(place)
    const from = placement(chosen.id)
      .place.subtract(eye)
      .applyRotationQuaternion(back)
    const unit = BELOW_CAMERA / -from.y
    const size = NAME_SIZE * HALF_SCREEN
    const small = size * NOTE_SIZE
    const under = small * NOTE_GAP
    const down =
      nameSide === 'below'
        ? spotOf(chosen.id).below * unit + NAME_GAP * HALF_SCREEN + size
        : (size - (note === '' ? 0 : under)) / 2
    const bottom = -from.z * unit - down
    const middle = -from.x * unit
    const aside = chosen.radius * unit + NAME_ASIDE * HALF_SCREEN
    const start = list.count
    const pen = createPen(list, hud, view.height, strength)
    const write = (words: string, y: number, high: number) => {
      const style = { size: high, opacity: 1 }
      if (nameSide === 'below') pen.wordsAround(words, middle, y, style)
      else if (nameSide === 'right') {
        pen.wordsFrom(words, middle + aside, y, style)
      } else pen.words(words, middle - aside, y, style)
    }
    write(name, bottom, size)
    if (note !== '') write(note, bottom - under, small)
    paint(list, start, list.count, spotOf(chosen.id).light)
  }

  return {
    get isOpen() {
      return isOpen()
    },
    get isShown() {
      return isShown()
    },
    get chosen() {
      return chosen
    },
    get lit() {
      return lit()
    },
    stand,
    lampOver() {
      const { turn, lamp } = stand() ?? { turn: HERE.turn, lamp: Vector3.Up() }
      return lamp.applyRotationQuaternion(inverse(turn)).normalize()
    },
    get things() {
      return clamp(1 - share.value / THINGS_UNTIL)
    },
    get glow() {
      return glow.value
    },
    goTo(world) {
      if (isOpen() && chosen.id !== world) choose(worldOf(world))
    },
    get note() {
      return note
    },
    set note(words) {
      note = words
    },
    step(by) {
      const next = WORLD_ORDER[WORLD_ORDER.indexOf(chosen.id) + by]
      if (isOpen() && next !== undefined) choose(worldOf(next))
    },
    move(milliseconds, glides) {
      if (!isOpen()) chosen = view.world
      const { id } = view.world
      const home = placeOf(id)
      // A moon goes on round its planet meanwhile, and takes the camera along. Else that would always be a little behind.
      if (isOpen()) {
        const target = spotOf(chosen.id).focus
        if (lastChosen?.id === chosen.id) {
          for (const axis of ['x', 'y', 'z'] as const) {
            focus[axis].value += target[axis] - lastChosen.focus[axis]
          }
        }
        lastChosen = { id: chosen.id, focus: target }
      } else {
        lastChosen = undefined
        if (last.id === id) {
          for (const axis of ['x', 'y', 'z'] as const) {
            focus[axis].value += home[axis] - last.place[axis]
          }
        }
      }
      last = { id, place: home }
      if (!isShown()) {
        if (!isOpen()) return
        lookAt(home)
        placeName()
        Object.assign(height, still(Math.log(mapDistance(chosen))))
      }
      const way = bestSide() === nameSide ? 1 : -1
      nameShare = clamp(nameShare + (way * milliseconds) / NAME_MS)
      if (nameShare === 0) nameSide = bestSide()
      const goal = isOpen() ? spotOf(chosen.id).focus : home
      const isHome = chosen.id === view.world.id
      const time = glides ? milliseconds : 60_000
      const go = (gliding: Gliding, to: number, stiffness = STIFFNESS) =>
        glide(gliding, to, stiffness, time)
      go(share, isOpen() ? 1 : 0)
      go(focus.x, goal.x)
      go(focus.y, goal.y)
      go(focus.z, goal.z)
      go(height, Math.log(mapDistance(chosen)))
      go(glow, isHome ? 1 : 0, GLOW_STIFFNESS)
      if (!isOpen() && share.value < ARRIVED) Object.assign(share, still())
    },
    camera,
    overGlobe() {
      const { rotation, distance } = camera()
      if (!isShown()) return { rotation, distance }
      const up = Vector3.Up().applyRotationQuaternion(rotation)
      const eye = up.scale(distance).addInPlace(toScene(focusNow()))
      const far = eye.length()
      return {
        rotation: turnTo(up, eye.scale(1 / far)).multiply(rotation),
        distance: far,
      }
    },
    fill({
      map: {
        far,
        sun,
        circles,
        cells: mapCells,
        rocks: mapRocks,
        ships: mapShips,
        signs,
        ground,
      },
    }) {
      const seen = clamp((share.value - 0.1) / 0.5)
      const left = sky()
      /** From how it is in the sky to how it is on the map. */
      const change = (from: number, to: number) => from * left + to * (1 - left)
      const flat = turned(Quaternion.Identity())
      const line = lineOn(view.height) / HALF_SCREEN
      const place = camera()
      const eye = eyeOf(place)
      const isInSky = createSkyTest(
        view.world,
        eye,
        new Vector3(0, -1, 0).applyRotationQuaternion(
          place.rotation.multiply(place.tilt)
        ),
        view.width / view.height
      )
      const isSeen = ({ place, scale }: BodyPlace, reach: number) =>
        isShown() || isInSky(place, reach * scale)
      const above = Vector3.Up().applyRotationQuaternion(turned(MAP_ROTATION))
      for (const id of ALL_BODIES) {
        if (id === lit().id) continue
        const { place, turn } = spotOf(id)
        const at = id === view.world.id ? HERE : placeIn(eye, place, turn)
        if (!isSeen(at, radiusOf(id))) continue
        const toCamera = eye.subtract(at.place).normalize()
        const over = lampBetween(
          toCamera.scaleInPlace(left).addInPlace(above.scale(1 - left)),
          spotOf(id).place.applyRotationQuaternion(flat),
          change(SKY_NIGHT, 1)
        )
        addBody(far[id], id, at, eye, {
          over,
          lamp: change(SKY_LAMP, lampOnMap()),
          poles: change(SKY_POLES, 1),
        })
        const size = (radiusOf(id) * at.scale) / eye.subtract(at.place).length()
        const isLarge = clamp(size / SMALLEST - 1)
        far[id].colors.set([
          left,
          1,
          1,
          change(SKY_OPACITY * isLarge, BALL_OPACITY),
        ])
      }

      const middle = placeIn(eye, Vector3.Zero(), Quaternion.Identity())
      if (isSeen(middle, SUN_RADIUS)) {
        const bright = change(SKY_SUN, 1)
        const up = new Vector3(0, 0, -1).applyRotationQuaternion(
          place.rotation.multiply(place.tilt)
        )
        addSun(sun, middle, eye, up, [bright, bright, bright])
        sun.colors[3] = change(0.75, BALL_OPACITY)
      }

      const over =
        stand()?.lamp ??
        new Vector3(
          0,
          view.distance + SPOTLIGHT_HEIGHT,
          nudgeAt(view.distance)
        ).applyRotationQuaternion(view.rotation)
      lightGround(ground, lit().id, stand() ?? HERE, eye, over, lampOnMap())

      const halo = placement('halo')
      if (isSeen(halo, reachOf('halo'))) {
        const front = view.world.id === 'halo' ? left : 0
        const strength = change(SKY_RINGS, STRONG)
        const add = (
          radius: number,
          look: { line: number } | { band: number },
          opacity: number
        ) =>
          addCircle(
            circles,
            halo.turn,
            halo.place,
            0,
            radius * halo.scale,
            { ...look, front },
            [...spotOf('halo').light, opacity * strength]
          )
        for (const { from, to, light } of RING_BANDS) {
          const [a = 0, b = 0] = [HALO_RINGS[from], HALO_RINGS[to]]
          add((a + b) / 2, { band: (b - a) / (a + b) }, light)
        }
        for (const radius of HALO_RINGS) add(radius, { line }, 1)
      }
      if (!isShown()) return

      const ambient = 1 - clamp(1 - share.value / THINGS_UNTIL)
      if (ambient > 0) {
        const now = clockNow()
        const seconds = now / 1000
        const shipLooks = Object.values(mapShips)
        for (const [worldIndex, id] of WORLD_ORDER.entries()) {
          const at = placement(id)
          const radius = radiusOf(id)
          const rockCount = Math.min(16, Math.max(6, Math.round(radius * 1.8)))
          const shipCount = Math.min(5, Math.max(2, Math.round(radius * 0.55)))
          const sizeBoost = 1 + Math.min(0.6, radius * 0.05)
          const worldCells = cellsOf(id)

          for (let i = 0; i < rockCount; i++) {
            const list = mapRocks[(worldIndex + i) % mapRocks.length]
            if (list === undefined) continue
            const seed = worldIndex * 31 + i * 7 + 1
            const inc = ((seed * 0.6180339) % 1) * Math.PI - Math.PI / 2
            const asc = seed * GOLDEN_ANGLE
            const speed = AMBIENT_ROCK_SPEED * (0.7 + ((seed * 0.37) % 1) * 0.6)
            const phase = seed * 1.3 + seconds * speed
            const lane = ((i % 3) - 1) * 0.015
            const orbitRadius = radius * (1.06 + lane) * at.scale
            const scale =
              AMBIENT_ROCK_SCALE *
              sizeBoost *
              (0.7 + (i % 3) * 0.25) *
              at.scale *
              ambient
            const plane = Quaternion.RotationAxis(
              new Vector3(0, 0, 1),
              inc
            ).multiply(Quaternion.RotationAxis(new Vector3(0, 1, 0), asc))
            const localOrbitQ = plane.multiply(
              Quaternion.RotationAxis(new Vector3(1, 0, 0), phase)
            )
            const localUp = localUpOf(localOrbitQ)
            worldCells.visit(localUp, now)
            const orbitQ = at.turn.multiply(localOrbitQ)
            addColoredInstanceAt(
              list,
              orbitQ,
              at.place,
              0,
              orbitRadius,
              0,
              phase * 0.5,
              scale,
              thingColorAt(id, localUp.y)
            )
          }

          for (let i = 0; i < shipCount; i++) {
            const look = shipLooks[(worldIndex + i) % shipLooks.length]
            if (look === undefined) continue
            const seed = worldIndex * 43 + i * 13 + 5
            const inc = ((seed * 0.4142135) % 1) * Math.PI - Math.PI / 2
            const asc = seed * GOLDEN_ANGLE + 1.1
            const speed = AMBIENT_SHIP_SPEED * (0.8 + ((seed * 0.29) % 1) * 0.4)
            const phase = seed * 0.9 + seconds * speed
            const orbitRadius = radius * (1.08 + (i % 2) * 0.025) * at.scale
            const scale = AMBIENT_SHIP_SCALE * sizeBoost * at.scale * ambient
            const plane = Quaternion.RotationAxis(
              new Vector3(0, 0, 1),
              inc
            ).multiply(Quaternion.RotationAxis(new Vector3(0, 1, 0), asc))
            const localOrbitQ = plane.multiply(
              Quaternion.RotationAxis(new Vector3(1, 0, 0), phase)
            )
            const localUp = localUpOf(localOrbitQ)
            worldCells.visit(localUp, now)
            const orbitQ = at.turn.multiply(localOrbitQ)
            // Ship shapes point along +X; local +Z is forward along the X-axis great circle.
            addColoredInstanceAt(
              look,
              orbitQ,
              at.place,
              0,
              orbitRadius,
              0,
              -Math.PI / 2,
              scale,
              thingColorAt(id, localUp.y)
            )
          }

          ambientScratch.count = 0
          worldCells.fill(ambientScratch, now, ALWAYS_DRAWN, FULL_STRENGTH)
          copyCellsAt(
            mapCells,
            ambientScratch,
            at,
            spotOf(id).light,
            AMBIENT_CELL_OPACITY * ambient
          )
        }
      }

      for (const id of ALL_BODIES) {
        const { orbit, light, below } = spotOf(id)
        const radius = radiusOf(id)
        const near = isBare(id) ? 0 : nearness(id)
        const faint = isBare(id) ? FAINTEST : FAINT
        const strength = faint + (STRONG - faint) * near
        const gap = (radius * ORBIT_GAP) / orbit.radius
        // It makes room for the name, on the side where that is. Where the orbit goes across the screen it need not.
        const half = slope * mapDistance({ radius })
        const across = Math.cos(orbit.angle)
        const side = id === chosen.id ? nameSide : 'below'
        const long =
          side === 'below'
            ? Math.min(1, 2 * Math.abs(across)) *
              ((below + (NAME_GAP + NAME_SIZE) * half) * DOWN)
            : Math.abs(Math.sin(orbit.angle)) *
              (radius + (NAME_ASIDE + NAME_WIDTH) * half)
        const room = long / orbit.radius
        const named = id === chosen.id ? near * nameShare : near
        const wide = gap + Math.max(0, room - gap) * named * seen
        const isAfter = side === 'left' || (side === 'below' && across < 0)
        const { place, scale } = placeIn(eye, orbit.centre, HERE.turn)
        addCircle(
          circles,
          turned(orbit.turn),
          place,
          Math.PI - orbit.angle,
          orbit.radius * scale,
          {
            line,
            fade: ORBIT_FADE,
            after: isAfter ? wide : gap,
            before: isAfter ? gap : wide,
          },
          [...light, strength * seen]
        )
      }
      writeName(signs, place)
    },
  }
}
