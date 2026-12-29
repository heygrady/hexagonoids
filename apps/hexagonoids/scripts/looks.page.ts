/** The page that `looks.mjs` opens. It plays a game without the site around it, and draws only its last picture. */

import {
  GLOBE_ROCKS,
  Quaternion,
  Vector3,
  unitPointToQuaternion,
  type WorldId,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import {
  createOpponentPilots,
  createRulePilot,
} from '@heygrady/hexagonoids-engine'

import { DEFAULT_PLAYER_ID } from '../src/components/hexagonoids/constants'
import {
  createWasmEngine,
  preloadWasmGameRuntime,
} from '../src/components/hexagonoids/engine/wasmEngine'
import { createFrame } from '../src/components/hexagonoids/frame/frame'
import { createView, lookAt } from '../src/components/hexagonoids/frame/view'
import {
  easeZoom,
  nextZoom,
  type Zoom,
} from '../src/components/hexagonoids/frame/zoom'
import { FIELD_OF_VIEW } from '../src/components/hexagonoids/render/camera'
import { createRenderer } from '../src/components/hexagonoids/render/renderer'
import {
  setClock,
  type BodyId,
  placeOf,
  turnOf,
} from '../src/components/hexagonoids/worlds/solarSystem'
import {
  WORLD_LIGHTS,
  type WorldLight,
} from '../src/components/hexagonoids/worlds/worldLights'

export interface Look {
  world: WorldId
  /** Where the player is, in degrees, or a body that the player should see beside the globe. */
  lat: number
  lng: number
  sees?: BodyId | 'sun'
  over?: boolean
  zoom: Zoom
  seconds: number
  /** Another light than the one of the world. */
  light?: WorldLight
  /** What the clock of the solar system says at the end. */
  time?: number
}

const FRAME = 1000 / 60
const RAD = Math.PI / 180
const canvas = document.querySelector('canvas')
if (canvas === null) throw new Error('No canvas')
const renderer = createRenderer(canvas, (error) => {
  throw error
})

/** The place from where a body is halfway between the globe and the right edge of the screen, or as near to that as it gets. */
function placeToSee(
  id: WorldId,
  body: BodyId | 'sun',
  zoom: Zoom,
  /** Whether the body is behind the camera, and over the player. */
  over: boolean
) {
  const view = createView(worldOf(id), innerWidth, innerHeight)
  view.zoom = zoom
  easeZoom(view, 60_000)
  const { x, y, z, w } = turnOf(id)
  const there = body === 'sun' ? Vector3.Zero() : placeOf(body)
  const way = there
    .subtract(placeOf(id))
    .applyRotationQuaternion(new Quaternion(-x, -y, -z, w))
    .normalize()
    .scaleInPlace(over ? -1 : 1)
  const half = Math.tan(FIELD_OF_VIEW / 2)
  const edge = (half * innerWidth) / innerHeight
  const globe = Math.tan(
    Math.asin(Math.min(0.99, view.world.radius / view.distance))
  )
  const goal = over ? 0 : Math.min(edge * 0.8, (globe + edge) / 2)
  let best = { off: Number.POSITIVE_INFINITY, lat: 0, lng: 0 }
  for (let lat = -88; lat <= 88; lat += 1) {
    for (let lng = -180; lng < 180; lng += 1) {
      const cos = Math.cos(lat * RAD)
      lookAt(view, {
        x: cos * Math.cos(lng * RAD),
        y: Math.sin(lat * RAD),
        z: cos * Math.sin(lng * RAD),
      })
      const q = view.rotation
      const seen = way.applyRotationQuaternion(
        new Quaternion(-q.x, -q.y, -q.z, q.w)
      )
      if (seen.y >= -0.1) continue
      // Nearer to the equator is better, where the game is brightest.
      const off =
        Math.hypot(-seen.x / -seen.y - goal, -seen.z / -seen.y) +
        Math.abs(lat) / 2000
      if (off < best.off) best = { off, lat, lng }
    }
  }
  return best
}

async function look({ sees, over = false, ...what }: Look) {
  const { world: id, zoom, seconds, light } = what
  const time = (what.time ?? seconds) * 1000
  setClock(time)
  const { lat, lng } =
    sees === undefined ? what : placeToSee(id, sees, zoom, over)

  const { lists, draw, commit } = await renderer
  if (light !== undefined) Object.assign(WORLD_LIGHTS, { [id]: light })
  const world = worldOf(id)
  await preloadWasmGameRuntime()
  const game = createWasmEngine({ seed: `look-${id}`, world })
  const { state, rng, tick } = game
  game.startArena(8, GLOBE_ROCKS)
  const place = {
    x: Math.cos(lat * RAD) * Math.cos(lng * RAD),
    y: Math.sin(lat * RAD),
    z: Math.cos(lat * RAD) * Math.sin(lng * RAD),
  }
  const player = state.players.get(DEFAULT_PLAYER_ID)
  const ship = state.ships.get(player?.shipId ?? '')
  if (player === undefined || ship === undefined) throw new Error('No ship')
  Object.assign(ship, place, {
    orientation: unitPointToQuaternion(place.x, place.y, place.z),
  })
  const pilots = createOpponentPilots(() => createRulePilot(rng))
  const frame = createFrame(game, innerWidth, innerHeight, (rock) => {
    const n = Number(rock)
    return Number.isFinite(n) ? n % 4 : 0
  })
  frame.startGame()
  frame.hud.corner = ['1200 generations', 'Average 4300']
  while (frame.view.zoom !== zoom) nextZoom(frame.view, true)
  for (let time = 0; time < seconds * 1000; time += FRAME) {
    // Nothing hits the player, who stays at that place and flies only at the end.
    player.regeneratedAt = state.now
    const left = seconds * 1000 - time
    const keys = {
      left: left > 1000 && left < 1150,
      right: false,
      thrust: left < 700,
      fire: left < 500,
    }
    easeZoom(frame.view, FRAME)
    frame.map.move(FRAME, false)
    tick({ ...pilots(state), [DEFAULT_PLAYER_ID]: keys }, FRAME, frame.hooks)
    if (left < 300) player.regeneratedAt = null
    frame.fill(lists)
  }
  setClock(time)
  draw(() => {
    frame.fill(lists)
    commit(frame.picture)
  })
}

Object.assign(window, { look })
