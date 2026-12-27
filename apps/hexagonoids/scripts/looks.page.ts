/** The page that `looks.mjs` opens. It plays a game without the site around it, and draws only its last picture. */

import {
  createGame,
  startArena,
  unitPointToQuaternion,
  type WorldId,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import {
  createOpponentPilots,
  createRulePilot,
} from '@heygrady/hexagonoids-engine'

import { DEFAULT_PLAYER_ID } from '../src/components/hexagonoids/constants'
import { createFrame } from '../src/components/hexagonoids/frame/frame'
import {
  easeZoom,
  nextZoom,
  type Zoom,
} from '../src/components/hexagonoids/frame/zoom'
import { opponentsOn } from '../src/components/hexagonoids/menu/settings'
import { createRenderer } from '../src/components/hexagonoids/render/renderer'
import {
  WORLD_LIGHTS,
  type WorldLight,
} from '../src/components/hexagonoids/worlds/worldLights'

export interface Look {
  world: WorldId
  /** Where the player is, in degrees. */
  lat: number
  lng: number
  zoom: Zoom
  seconds: number
  /** Another light than the one of the world. */
  light?: WorldLight
}

const FRAME = 1000 / 60
const RAD = Math.PI / 180
const canvas = document.querySelector('canvas')
if (canvas === null) throw new Error('No canvas')
const renderer = createRenderer(canvas, (error) => {
  throw error
})

async function look({ world: id, lat, lng, zoom, seconds, light }: Look) {
  const { lists, draw, commit, prepareMap } = await renderer
  prepareMap()
  if (light !== undefined) Object.assign(WORLD_LIGHTS, { [id]: light })
  const world = worldOf(id)
  const game = createGame({ seed: `look-${id}`, world })
  const { state, rng, tick } = game
  startArena(state, DEFAULT_PLAYER_ID, opponentsOn(world, 8), rng)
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
  const frame = createFrame(
    game,
    innerWidth,
    innerHeight,
    (rock) => Number(rock.slice(5)) % 4
  )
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
  draw(() => {
    frame.fill(lists)
    commit(frame.picture)
  })
}

Object.assign(window, { look })
