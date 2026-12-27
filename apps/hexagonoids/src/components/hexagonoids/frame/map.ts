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

import { SPOTLIGHT_HEIGHT } from '../constants'
import {
  type CameraPlace,
  FIELD_OF_VIEW,
  globeDistance,
  MAP_ROTATION,
  MAP_BRIGHTNESS,
  mapDistance,
  mapLampOver,
} from '../render/camera'
import {
  addCircle,
  addInstance,
  type ColoredInstances,
  type Lists,
} from '../render/instances'
import type { MapStand, Placement } from '../render/mapScene'
import {
  orbitOf,
  placeOf,
  HALO_RINGS,
  turnOf,
  WORLD_ORDER,
} from '../worlds/solarSystem'
import { type LightColor, WORLD_LIGHTS } from '../worlds/worldLights'
import { BELOW_CAMERA, HALF_SCREEN, hudAt } from './hud'
import { createPen, lineOn } from './lines'
import { type Gliding, glide } from './motion'
import { tiltAt, type View } from './view'

/** The camera looks a little past the chosen world, towards the middle of the map. This is the share of the way there. */
const PULL = 0.12
const MIDDLE = new Vector3(-85, 0, 0)

/** How stiff the springs are that carry the camera. It is there in about a second. */
const STIFFNESS = 5

/** The flight is over when so little of it is left. */
const ARRIVED = 0.0005

/** The name of a world: how large, and how far below. Both are shares of half of the screen's height. */
const NAME_SIZE = 0.1
const NAME_GAP = 0.1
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

/** Ships and rocks shrink away in the first part of the flight. From further away they would only flicker. */
const THINGS_UNTIL = 0.3

/** How strong the lines are, and that of the chosen world. */
const FAINT = 0.55
const STRONG = 0.9
/** No line or name is darker than this. */
const READABLE = 0.5
/** An orbit begins and ends so far from its world, in the radii of that. */
const ORBIT_GAP = 1.4
/** It is brightest at its world, and on the other side of the sun this share of the light is gone. */
const ORBIT_FADE = 0.75

const HERE: Placement = {
  place: Vector3.Zero(),
  turn: Quaternion.Identity(),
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
  /** Add the other worlds, the orbits and the name of the chosen world. */
  fill(lists: Lists): void
}

const still = (value = 0): Gliding => ({ value, speed: 0 })
const clamp = (value: number) => Math.max(0, Math.min(1, value))
const inverse = ({ x, y, z, w }: Quaternion) => new Quaternion(-x, -y, -z, w)

/** The shortest turn from one way to another. Both have a length of 1, and they are not opposite. */
function turnTo(from: Vector3, to: Vector3): Quaternion {
  const { x, y, z } = Vector3.Cross(from, to)
  return new Quaternion(x, y, z, 1 + Vector3.Dot(from, to)).normalize()
}

function between(a: Quaternion, b: Quaternion, share: number): Quaternion {
  const dot = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w
  const angle = Math.acos(Math.min(1, Math.abs(dot)))
  const sine = Math.sin(angle)
  const near = sine < 1e-6
  const from = near ? 1 - share : Math.sin((1 - share) * angle) / sine
  const to =
    (near ? share : Math.sin(share * angle) / sine) * (dot < 0 ? -1 : 1)
  return new Quaternion(
    a.x * from + b.x * to,
    a.y * from + b.y * to,
    a.z * from + b.z * to,
    a.w * from + b.w * to
  ).normalize()
}

/** Half of the one pole's light and half of the other's, as bright as the screen can show it. */
function lightOf(id: WorldId): LightColor {
  const { north, south } = WORLD_LIGHTS[id]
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

/** Everything about a world that never changes. */
const SPOTS = Object.fromEntries(
  WORLD_ORDER.map((id) => {
    const place = placeOf(id)
    const focus = place.scale(1 - PULL).addInPlace(MIDDLE.scale(PULL))
    return [
      id,
      {
        place,
        turn: turnOf(id),
        focus,
        orbit: orbitOf(id),
        light: lightOf(id),
        below: WORLDS[id].radius * (id === 'halo' ? RINGS_BELOW : 1),
      },
    ]
  })
) as Record<
  WorldId,
  {
    place: Vector3
    turn: Quaternion
    focus: Vector3
    orbit: ReturnType<typeof orbitOf>
    light: LightColor
    /** How far down it goes on the screen, with all that belongs to it. */
    below: number
  }
>

export function createMap(view: View): WorldMap {
  let chosen = view.world
  let note = ''
  /** How far the camera is on its way from the game to the map. */
  const share = still()
  /** What it looks at, in the space of the map. */
  const focus = { x: still(), y: still(), z: still() }
  const height = still(Math.log(mapDistance(chosen)))
  const glow = still(1)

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
    const { place, turn } = SPOTS[view.world.id]
    return point.subtract(place).applyRotationQuaternion(inverse(turn))
  }
  const turned = (turn: Quaternion) =>
    inverse(SPOTS[view.world.id].turn).multiply(turn)

  const placement = (id: WorldId): Placement =>
    id === view.world.id
      ? HERE
      : { place: toScene(SPOTS[id].place), turn: turned(SPOTS[id].turn) }

  const camera = (): CameraPlace => {
    const { rotation, distance } = view
    const tilt = tiltAt(view)
    if (!isShown()) return { rotation, distance, tilt }
    const far = share.value
    const distanceNow = Math.exp(
      Math.log(distance) * (1 - far) + height.value * far
    )
    return {
      rotation: between(rotation, turned(MAP_ROTATION), far),
      distance: distanceNow,
      tilt: tiltAt({ ...view, distance: distanceNow }),
      focus: toScene(focusNow()),
    }
  }

  const stand = (): MapStand | undefined => {
    if (!isShown()) return undefined
    const { width, height } = view
    const { distance, rotation } = camera()
    const world = lit()
    const { place, turn } = placement(world.id)
    const over = Vector3.Up().applyRotationQuaternion(rotation)
    const goal = mapLampOver(SPOTS[world.id].place).applyRotationQuaternion(
      turned(Quaternion.Identity())
    )
    const far = share.value
    const most = globeDistance(world, width / height)
    const lamp = over
      .scale(1 - far)
      .addInPlace(goal.scale(far))
      .normalize()
      .scale(Math.min(distance, most) + SPOTLIGHT_HEIGHT)
    const brightness = 1 + (MAP_BRIGHTNESS - 1) * far
    return { place, turn, lamp, brightness }
  }

  /** How near the camera is to a world, from 0 to 1. */
  const nearness = (id: WorldId) =>
    clamp(1 - focusNow().subtract(SPOTS[id].focus).length() / 12)

  const writeName = (list: ColoredInstances, place: CameraPlace) => {
    const { name } = WORLDS[chosen.id]
    const strength = nearness(chosen.id) * share.value ** 4
    if (strength < 0.01) return
    const hud = hudAt(place)
    // Where the world is on the screen, in the units of the hud.
    const back = inverse(hud.turned)
    const eye = new Vector3(0, place.distance, 0)
      .applyRotationQuaternion(place.rotation)
      .addInPlace(toScene(focusNow()))
    const from = placement(chosen.id)
      .place.subtract(eye)
      .applyRotationQuaternion(back)
    const unit = BELOW_CAMERA / -from.y
    const size = NAME_SIZE * HALF_SCREEN
    const below = SPOTS[chosen.id].below * unit + NAME_GAP * HALF_SCREEN + size
    const bottom = -from.z * unit - below
    const start = list.count
    const pen = createPen(list, hud, view.height, strength)
    pen.wordsAround(name, -from.x * unit, bottom, { size, opacity: 1 })
    if (note !== '') {
      const small = size * NOTE_SIZE
      const under = bottom - small * NOTE_GAP
      pen.wordsAround(note, -from.x * unit, under, { size: small, opacity: 1 })
    }
    paint(list, start, list.count, SPOTS[chosen.id].light)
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
      if (isOpen()) chosen = worldOf(world)
    },
    get note() {
      return note
    },
    set note(words) {
      note = words
    },
    step(by) {
      const next = WORLD_ORDER[WORLD_ORDER.indexOf(chosen.id) + by]
      if (isOpen() && next !== undefined) chosen = worldOf(next)
    },
    move(milliseconds, glides) {
      if (!isOpen()) chosen = view.world
      const home = SPOTS[view.world.id].place
      if (!isShown()) {
        if (!isOpen()) return
        lookAt(home)
        Object.assign(height, still(Math.log(mapDistance(chosen))))
      }
      const goal = isOpen() ? SPOTS[chosen.id].focus : home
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
    fill(lists) {
      if (!isShown()) return
      const { far, sun, circles, signs } = lists.map
      const seen = clamp((share.value - 0.1) / 0.5)
      const flat = turned(Quaternion.Identity())
      const line = lineOn(view.height) / HALF_SCREEN

      for (const id of WORLD_ORDER) {
        const { orbit, light, below } = SPOTS[id]
        const { radius } = WORLDS[id]
        const near = nearness(id)
        const strength = FAINT + (STRONG - FAINT) * near
        const gap = (radius * ORBIT_GAP) / orbit.radius
        // Towards the camera it makes room for the name.
        const name = (NAME_GAP + NAME_SIZE) * slope * mapDistance(WORLDS[id])
        const room = ((below + name) * DOWN) / orbit.radius
        addCircle(
          circles,
          flat,
          toScene(orbit.centre),
          Math.PI - orbit.angle,
          orbit.radius,
          {
            line,
            fade: ORBIT_FADE,
            after: gap,
            before: gap + Math.max(0, room - gap) * near * seen,
          },
          [...light, strength * seen]
        )
        if (id === lit().id) continue
        const { place, turn } = placement(id)
        const { x, y, z } = place.applyRotationQuaternion(inverse(turn))
        addInstance(far[id], turn, x, y, z, 0, 1)
        far[id].colors.set([1, 1, 1, seen])
      }

      const middle = toScene(Vector3.Zero())
      const { x, y, z } = middle.applyRotationQuaternion(inverse(flat))
      addInstance(sun, flat, x, y, z, 0, 1)
      sun.colors.set([1, 1, 1, seen])

      const halo = placement('halo')
      for (const radius of HALO_RINGS) {
        const light = SPOTS.halo.light
        addCircle(circles, halo.turn, halo.place, 0, radius, { line }, [
          ...light,
          STRONG * seen,
        ])
      }
      writeName(signs, camera())
    },
  }
}
