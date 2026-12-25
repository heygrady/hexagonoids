/**
 * The only file that knows about Babylon Lite.
 *
 * It makes the scene once. After that a frame fills lists and moves the camera and the light, so
 * nothing is created or thrown away while the game runs. It holds no signals and is not a component.
 */

import {
  addToScene,
  createBankedFreeCamera,
  createDirectionalLight,
  createEngine,
  createMeshFromData,
  createSceneContext,
  createSpotLight,
  createStandardMaterial,
  disposeEngine,
  disposeScene,
  type EngineContext,
  enableThinInstanceDynamicDrawCount,
  type Mesh,
  onBeforeRender,
  onEngineDeviceLost,
  registerScene,
  type StandardMaterialProps,
  setLightDiffuseColor,
  setLightIntensity,
  setMeshVisible,
  setThinInstanceColors,
  setThinInstanceCount,
  setThinInstances,
  startEngine,
  stopEngine,
} from '@babylonjs/lite'

import {
  CAMERA_RADIUS,
  CELL_VISITED_OPACITY,
  RADIUS,
  SPOTLIGHT_HEIGHT,
} from '../constants'
import { FIELD_OF_VIEW, NUDGE } from './camera'
import { globeShape } from './globe'
import {
  createLists,
  type Instances,
  type Lists,
  type Rotation,
} from './instances'
import { DIGITS, SHAPES, type Shape, triangleShape } from './shapes'

type Color = [red: number, green: number, blue: number]

const GREY: Color = [0x24 / 255, 0x24 / 255, 0x24 / 255]
const CRIMSON: Color = [0xdc / 255, 0x14 / 255, 0x3c / 255]
const MAGENTA: Color = [1, 0, 1]
const TEAL: Color = [0, 1, 1]
const BLACK: Color = [0, 0, 0]

/** There is no WebGPU here: not in this browser, or not on this computer. */
export class NoWebGpuError extends Error {
  override name = 'NoWebGpuError'
}

/** The colour of the light over the camera. Make a new one when it changes. */
export interface SpotColor {
  readonly color: Color
  readonly intensity: number
}

export interface Renderer {
  /** Empty these and fill them again in every frame. */
  readonly lists: Lists
  /** Send the lists, and put the camera and its light where `rotation` carries them. */
  commit(rotation: Rotation, spot: SpotColor): void
  /** Draw from now on. Resolves when the first picture is there. */
  start(frame: Frame): Promise<void>
  /** Draw no more until the next `start`. When `frame` calls this, its picture is the last one. */
  stop(): void
  dispose(): void
}

/** Called before each picture, with the time since the last one: 0 for the first after `start`. */
export type Frame = (milliseconds: number) => void

/**
 * Fails with a `NoWebGpuError` when there is no WebGPU. Any other error is a fault.
 *
 * A computer can take the graphics device away: it slept, or the driver started again. The renderer
 * then makes the scene again on a new device and goes on. If it cannot, the picture has stopped, and
 * it calls `onLost`.
 */
export async function createRenderer(
  canvas: HTMLCanvasElement,
  onLost: (error: unknown) => void
): Promise<Renderer> {
  const lists = createLists()
  let drawing = await createDrawing(canvas, lists)
  let frame: Frame | undefined
  let last: Parameters<Renderer['commit']> | undefined
  let disposed = false

  // Lite has `enableDeviceLostSceneRecovery` for this. In 1.48.0 it goes on using the matrices of the
  // old device, and that crashes the page.
  const replace = async () => {
    drawing.dispose()
    drawing = await createDrawing(canvas, lists)
    if (disposed) return drawing.dispose()
    watch()
    if (frame !== undefined) return drawing.start(frame)
    // The game is paused, and the new canvas is empty. The lists still hold the last picture.
    if (last !== undefined) {
      const picture = last
      await drawing.start(() => {
        drawing.commit(...picture)
        drawing.stop()
      })
    }
  }
  const watch = () => {
    drawing.onLost(() => {
      replace().catch((error: unknown) => {
        if (!disposed) onLost(error)
      })
    })
  }
  watch()

  return {
    lists,
    commit(...picture) {
      last = picture
      drawing.commit(...picture)
    },
    start(each) {
      frame = each
      return drawing.start(each)
    },
    stop() {
      frame = undefined
      drawing.stop()
    },
    dispose() {
      disposed = true
      drawing.dispose()
    },
  }
}

/** The scene on one graphics device. */
interface Drawing extends Omit<Renderer, 'lists'> {
  onLost(callback: () => void): void
}

async function createDrawing(
  canvas: HTMLCanvasElement,
  lists: Lists
): Promise<Drawing> {
  const engine = await startWebGpu(canvas)
  const scene = createSceneContext(engine)
  scene.clearColor = { r: 15 / 255, g: 23 / 255, b: 41 / 255, a: 0.4 / 255 }

  // The camera looks straight down, so "up" on the screen is -z.
  const camera = createBankedFreeCamera(
    { x: 0, y: CAMERA_RADIUS, z: NUDGE },
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: -1 }
  )
  camera.fov = FIELD_OF_VIEW
  camera.nearPlane = 0.1
  camera.farPlane = 20
  scene.camera = camera

  const up = createDirectionalLight([0, 1, 0], 2)
  setLightDiffuseColor(up, MAGENTA)
  up.specular = MAGENTA
  const down = createDirectionalLight([0, -1, 0], 1.6)
  setLightDiffuseColor(down, TEAL)
  down.specular = TEAL
  const spot = createSpotLight(
    [0, CAMERA_RADIUS + SPOTLIGHT_HEIGHT, 0],
    [0, -1, 0],
    Math.PI / 3.5,
    2,
    3.7
  )
  spot.range = CAMERA_RADIUS + RADIUS + SPOTLIGHT_HEIGHT
  for (const light of [up, down, spot]) addToScene(scene, light)

  const add = (name: string, shape: Shape, material: StandardMaterialProps) => {
    const { positions, normals, indices } = shape
    const mesh = createMeshFromData(engine, name, positions, normals, indices)
    mesh.material = material
    addToScene(scene, mesh)
    return mesh
  }

  const ball = createStandardMaterial()
  ball.diffuseColor = GREY
  ball.specularColor = GREY
  ball.emissiveColor = GREY
  ball.alpha = 0.85
  add('globe', globeShape(4.8), ball).renderOrder = 200

  const drawn: Array<[Mesh, Instances]> = []
  const addList = (
    name: string,
    shape: Shape,
    material: StandardMaterialProps,
    list: Instances
  ) => {
    const mesh = add(name, shape, material)
    setThinInstances(mesh, list.matrices, list.matrices.length / 16)
    enableThinInstanceDynamicDrawCount(mesh)
    drawn.push([mesh, list])
    return mesh
  }

  const lit = createStandardMaterial()
  lit.diffuseColor = [0.6, 0.6, 0.6]
  lit.specularColor = BLACK
  lit.alpha = CELL_VISITED_OPACITY
  const cells = addList('cells', triangleShape(), lit, lists.cells)
  cells.renderOrder = 201
  setThinInstanceColors(cells, lists.cells.colors)

  const marked = createStandardMaterial()
  marked.diffuseColor = CRIMSON
  marked.specularColor = BLACK
  marked.emissiveColor = [CRIMSON[0] * 0.4, CRIMSON[1] * 0.4, CRIMSON[2] * 0.4]
  marked.alpha = 0.9
  const markers = addList('markers', triangleShape(), marked, lists.markers)
  markers.renderOrder = 202

  // One white material for everything that flies, and for the score.
  const common = createStandardMaterial()
  for (const [name, list] of Object.entries(lists.shapes)) {
    addList(name, SHAPES[name as keyof typeof SHAPES], common, list)
  }
  for (const [i, { shape }] of DIGITS.entries()) {
    const list = lists.digits[i]
    if (list !== undefined) addList(`digit${i}`, shape, common, list)
  }

  let sent: SpotColor | undefined
  let frame: Frame | undefined
  let ready: Promise<void> | undefined
  let running = false
  let disposed = false
  let stopWatching = () => {}
  // Once only: Lite calls these back in the reverse of the order in which they were added.
  onBeforeRender(scene, (milliseconds) => frame?.(milliseconds))

  const stop = () => {
    frame = undefined
    running = false
    stopEngine(engine)
  }

  return {
    onLost(callback) {
      stopWatching = onEngineDeviceLost(engine, callback)
    },
    commit(rotation, spotColor) {
      for (const [mesh, { count }] of drawn) {
        setMeshVisible(mesh, count > 0)
        if (count > 0) setThinInstanceCount(mesh, count)
      }
      setThinInstanceColors(cells, lists.cells.colors)

      camera.position.set(...turn(rotation, 0, CAMERA_RADIUS, NUDGE))
      camera.upVector.set(...turn(rotation, 0, 0, -1))
      const lamp = CAMERA_RADIUS + SPOTLIGHT_HEIGHT
      spot.position.set(...turn(rotation, 0, lamp, 0))
      spot.direction.set(...turn(rotation, 0, -1, 0))

      if (spotColor !== sent) {
        sent = spotColor
        spot.specular = spotColor.color
        setLightDiffuseColor(spot, spotColor.color)
        setLightIntensity(spot, spotColor.intensity)
      }
    },
    async start(each) {
      if (disposed) return
      frame = each
      ready ??= registerScene(scene)
      await ready
      // Stopped in the meantime, or drawing already.
      if (frame === undefined || running) return
      running = true
      await startEngine(engine)
    },
    stop,
    dispose() {
      if (disposed) return
      disposed = true
      stopWatching()
      stop()
      disposeScene(scene)
      disposeEngine(engine)
    },
  }
}

async function startWebGpu(canvas: HTMLCanvasElement): Promise<EngineContext> {
  try {
    return await createEngine(canvas, {
      alphaMode: 'premultiplied',
      // One pixel for each CSS pixel, also on a sharp screen.
      maxDevicePixelRatio: 1,
    })
  } catch (error) {
    // Lite's own error is only a number. Ask the browser what is missing.
    const gpu = (navigator as Partial<Navigator>).gpu
    if ((await gpu?.requestAdapter()) != null) throw error
    const missing = gpu === undefined ? 'browser' : 'computer'
    throw new NoWebGpuError(`This ${missing} has no WebGPU`, { cause: error })
  }
}

/** Where a point goes when the rotation `q` carries it. */
function turn(
  q: Rotation,
  x: number,
  y: number,
  z: number
): [x: number, y: number, z: number] {
  const tx = 2 * (q.y * z - q.z * y)
  const ty = 2 * (q.z * x - q.x * z)
  const tz = 2 * (q.x * y - q.y * x)
  return [
    x + q.w * tx + q.y * tz - q.z * ty,
    y + q.w * ty + q.z * tx - q.x * tz,
    z + q.w * tz + q.x * ty - q.y * tx,
  ]
}
