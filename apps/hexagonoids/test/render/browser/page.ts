/** The page that `renderer.browser.ts` opens. It draws a still scene with nothing but the renderer. */

import {
  Quaternion,
  Vector3,
  type WorldId,
  worldOf,
} from '@heygrady/hexagonoids-engine'
import { latLngToCell } from 'h3-js'

import {
  CAMERA_RADIUS,
  RADIUS,
  ROCK_LARGE_SCALE,
  SHIP_SCALE,
} from '../../../src/components/hexagonoids/constants'
import {
  addBody,
  lightGround,
} from '../../../src/components/hexagonoids/frame/bodies'
import { createLight } from '../../../src/components/hexagonoids/frame/light'
import { createPen } from '../../../src/components/hexagonoids/frame/lines'
import { createMap } from '../../../src/components/hexagonoids/frame/map'
import { createView } from '../../../src/components/hexagonoids/frame/view'
import {
  CAPITAL,
  FONT_SIZE,
} from '../../../src/components/hexagonoids/hud/glyphs'
import {
  addCell,
  addInstance,
  addTriangles,
  emptyLists,
  type Rotation,
} from '../../../src/components/hexagonoids/render/instances'
import {
  BALL_OPACITY,
  type SpotColor,
} from '../../../src/components/hexagonoids/render/lamps'
import {
  createRenderer,
  type Ground,
  NoWebGpuError,
  type Renderer,
} from '../../../src/components/hexagonoids/render/renderer'
import { cellMatrices } from '../../../src/components/hexagonoids/render/shapes'
import { WORLD_LIGHTS } from '../../../src/components/hexagonoids/worlds/worldLights'

export type Thing = 'ship' | 'rock' | 'word' | 'cell' | 'marker'

/** What the test can do on this page. */
export interface Tools {
  /** Make the renderer and draw the first picture. Says what went wrong, if anything did. */
  start(): Promise<string>
  /** Draw only these from now on, over the globe. */
  show(things: Thing[]): Promise<void>
  /**
   * Draw only a world from now on, as the map has it: in the light of the lamps, or as one of the others, whose light is in
   * their shader.
   */
  showOnMap(id: WorldId, how: 'lit' | 'far'): Promise<void>
  /** Make the renderer, and draw a single picture of the globe, and after a while one of a world as the map has it. */
  drawTwo(id: WorldId): Promise<void>
  /** How far the camera is from the middle of the globe, from the next picture on. */
  distance: number
  /** How it is turned about its own place. */
  tilt: Quaternion
  /** Reasons for which the graphics device went away, and what the renderer said about it. */
  losses: string[]
  reports: string[]
  /** How often a graphics device was handed out. */
  devices: number
  /** Stop, wait, draw one more picture, wait again. Says how many pictures there were each time. */
  stopAndDrawOne(): Promise<[whileStopped: number, afterOne: number]>
  /** Give the canvas another size, and draw one picture in it at once. */
  drawAt(width: number, height: number): void
  dispose(): void
}

/** The point of the globe under the camera. */
const onTop = new Vector3(0, RADIUS, 0)
/** Turn about the z axis, which moves a thing to the right on the screen. */
const right = (angle: number): Rotation => ({
  x: 0,
  y: 0,
  z: Math.sin(angle / 2),
  w: Math.cos(angle / 2),
})

let renderer: Renderer | undefined
let shown: Thing[] = []
let pictures = 0
const spot: SpotColor = { color: [0.5, 0.5, 1], intensity: 3.7 }
const home: Ground = { radius: RADIUS, light: WORLD_LIGHTS.home }
/** The cell under the camera. */
const middle = cellMatrices(latLngToCell(90, 0, 1), RADIUS)

let onMap: [WorldId, 'lit' | 'far'] | undefined

function drawOnMap(made: Renderer, id: WorldId, how: 'lit' | 'far') {
  const view = createView(worldOf(id), innerWidth, innerHeight)
  const map = createMap(view)
  view.zoom = 'map'
  map.move(1, false)
  const stand = map.stand()
  if (stand === undefined) throw new Error('No map')
  const camera = map.camera()
  const light = WORLD_LIGHTS[id]
  const spot = createLight(light)(map.lampOver())
  const ground = { radius: worldOf(id).radius, light }
  const { rotation, distance, focus } = camera
  const eye = new Vector3(0, distance, 0)
    .applyRotationQuaternion(rotation)
    .addInPlace(Object.assign(Vector3.Zero(), focus))
  if (how === 'lit') {
    const { lamp, brightness } = stand
    lightGround(made.lists.map.ground, id, stand, eye, lamp, brightness)
    return made.commit({ camera, spot, ground, stand })
  }
  const here = { ...stand, scale: 1 }
  const over = stand.lamp.normalizeToNew()
  const strength = { lamp: stand.brightness, poles: 1 }
  const list = made.lists.map.far[id]
  addBody(list, id, here, eye, { over, ...strength })
  list.colors[3] = BALL_OPACITY
  // The ground and the lamps are somewhere behind the camera.
  const place = new Vector3(0, 500, 500)
  made.commit({ camera, spot, ground: home, stand: { ...stand, place } })
}

function draw(made: Renderer) {
  const { lists } = made
  emptyLists(lists)
  pictures++
  if (onMap !== undefined) return drawOnMap(made, ...onMap)
  const has = (thing: Thing) => shown.includes(thing)
  if (has('ship')) {
    const { whole } = lists.ships.player
    addInstance(whole, right(-0.25), 0, RADIUS, 0, 0, SHIP_SCALE)
  }
  const [rock] = lists.rocks
  if (has('rock') && rock !== undefined) {
    addInstance(rock, right(0.25), 0, RADIUS, 0, 0, ROCK_LARGE_SCALE)
  }
  if (has('word')) {
    const place = { turned: Quaternion.Identity(), middle: onTop }
    const size = (0.3 * CAPITAL) / FONT_SIZE
    const style = { size, opacity: 1, bold: 0 }
    createPen(lists.words, place, innerHeight).wordsFrom('0', 0, 0, style)
  }
  if (has('cell')) addCell(lists.cells, middle, 1)
  if (has('marker')) addTriangles(lists.markers, middle)
  const [rotation, tilt] = [Quaternion.Identity(), tools.tilt]
  const camera = { rotation, tilt, distance: tools.distance }
  made.commit({ camera, spot, ground: home })
}

async function nextPictures() {
  const before = pictures
  while (pictures < before + 3) await new Promise(requestAnimationFrame)
}

const tools: Tools = {
  distance: CAMERA_RADIUS,
  tilt: Quaternion.Identity(),
  losses: [],
  reports: [],
  devices: 0,
  async start() {
    const canvas = document.querySelector('canvas')
    if (canvas === null) throw new Error('No canvas')
    try {
      const made = await createRenderer(canvas, (error) => {
        tools.reports.push(String(error))
      })
      renderer = made
      made.start(() => draw(made))
      return 'ok'
    } catch (error) {
      return error instanceof NoWebGpuError
        ? `no WebGPU: ${error.message}`
        : `fault: ${String(error)}`
    }
  },
  async show(things) {
    shown = things
    onMap = undefined
    await nextPictures()
  },
  async showOnMap(...how) {
    onMap = how
    await nextPictures()
  },
  async drawTwo(...far) {
    const canvas = document.querySelector('canvas')
    if (canvas === null) throw new Error('No canvas')
    const made = await createRenderer(canvas, () => {})
    made.draw(() => draw(made))
    await new Promise((resolve) => setTimeout(resolve, 1000))
    onMap = [...far, 'far']
    made.draw(() => draw(made))
  },
  async stopAndDrawOne() {
    if (renderer === undefined) throw new Error('Not started')
    const made = renderer
    const during = async (action: () => unknown) => {
      const before = pictures
      await action()
      await new Promise((resolve) => setTimeout(resolve, 300))
      return pictures - before
    }
    return [
      await during(() => made.stop()),
      await during(() => made.draw(() => draw(made))),
    ]
  },
  drawAt(width, height) {
    const canvas = document.querySelector('canvas')
    const made = renderer
    if (canvas === null || made === undefined) throw new Error('Not started')
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    made.draw(() => draw(made))
  },
  dispose: () => renderer?.dispose(),
}
Object.assign(window, { tools })

// Count the graphics devices, to know that one was really lost and another took its place.
if ('gpu' in navigator && navigator.gpu !== undefined) {
  const requestDevice = Reflect.get(GPUAdapter.prototype, 'requestDevice')
  GPUAdapter.prototype.requestDevice = async function (...args) {
    const device = await requestDevice.apply(this, args)
    tools.devices++
    device.lost.then(
      ({ reason }) => tools.losses.push(reason),
      () => {}
    )
    return device
  }
}
