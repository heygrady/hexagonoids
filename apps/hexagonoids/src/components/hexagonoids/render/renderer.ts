/**
 * This and `mapScene.ts` are the only files that know about Babylon Lite.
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
  createShaderMaterial,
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
  renderFrame,
  resizeEngine,
  resizeMeshGeometry,
  type StandardMaterialProps,
  setLightDiffuseColor,
  setLightIntensity,
  setMeshVisible,
  setThinInstanceColors,
  setThinInstanceCount,
  setThinInstances,
  startEngine,
  stopEngine,
  whenSceneBuildsComplete,
} from '@babylonjs/lite'

import {
  Quaternion,
  type SpatialPoint,
  Vector3,
} from '@heygrady/hexagonoids-engine'

import {
  CAMERA_RADIUS,
  CELL_VISITED_OPACITY,
  RADIUS,
  SPOTLIGHT_HEIGHT,
} from '../constants'
import type { LightColor, WorldLight } from '../worlds/worldLights'
import { type CameraPlace, FIELD_OF_VIEW, NUDGE, nudgeAt } from './camera'
import { globeShape } from './globe'
import {
  createLists,
  type Instances,
  type Lists,
  type Rotation,
} from './instances'
import {
  BALL_OPACITY,
  CELL_GREY,
  FROM_NORTH,
  FROM_SOUTH,
  forThings,
  GREY,
  LAMP_ANGLE,
  LAMP_EXPONENT,
  lampRange,
  SKY,
  type SpotColor,
} from './lamps'
import { LIGHT_UNIFORMS } from './lightShader'
import {
  createMapScene,
  createShade,
  type MapScene,
  type MapStand,
  ORDER,
  setRig,
  SHADE_SIZE,
} from './mapScene'
import {
  CELL_FRAGMENT,
  CELL_VERTEX,
  GROUND_FRAGMENT,
  GROUND_VERTEX,
} from './mapShaders'
import { type Shape, triangleShape } from './shapes'

type Color = [red: number, green: number, blue: number]

const CRIMSON: Color = [0xdc / 255, 0x14 / 255, 0x3c / 255]
const BLACK: Color = [0, 0, 0]

/** The camera sees this much further than the other side of the globe. */
const PAST_THE_GLOBE = 7.6
/** And with other bodies in the picture as far as this. It costs nothing to look so far. */
const PAST_ALL_BODIES = 10_000

/** Where the ground is without the map. */
const HOME = { place: Vector3.Zero(), turn: Quaternion.Identity() }

/** There is no WebGPU here: not in this browser, or not on this computer. */
export class NoWebGpuError extends Error {
  override name = 'NoWebGpuError'
}

/** The globe, and the light around it. Make a new one for another world. */
export interface Ground {
  readonly radius: number
  readonly light: WorldLight
}

/** Where everything stands for one picture. What there is to see is in the lists. */
export interface Picture {
  readonly camera: CameraPlace
  readonly spot: SpotColor
  readonly ground: Ground
  /** On the map of the worlds: where the ground is. Else it is in the middle of the scene. */
  readonly stand?: MapStand | undefined
}

export interface Renderer {
  /** Empty these and fill them again in every frame. */
  readonly lists: Lists
  /** Send the lists, and put the camera at its place, with its light behind it. */
  commit(picture: Picture): void
  /** Draw from now on, as often as the screen can show it. The canvas can change its size at any time. */
  start(frame: Frame): void
  /** Draw no more until the next `start`. The last picture stays. */
  stop(): void
  /**
   * Draw one picture at once while stopped, in the size that the canvas has now. Without it, the browser
   * stretches the last picture. Does nothing while the renderer draws anyway.
   */
  draw(frame: Frame): void
  dispose(): void
}

/** Called before each picture, with the milliseconds since the last one: 0 for the first after `start`. */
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
  let last: Picture | undefined
  let hasBodies = false
  let disposed = false

  // Lite has `enableDeviceLostSceneRecovery` for this. In 1.48.0 it goes on using the matrices of the
  // old device, and that crashes the page.
  const replace = async () => {
    drawing.dispose()
    drawing = await createDrawing(canvas, lists, true)
    if (disposed) return drawing.dispose()
    watch()
    if (frame !== undefined) drawing.start(frame)
    // The game is paused, and the new canvas is empty.
    else drawAgain()
  }
  /** The last picture. The lists still hold it. Does nothing while the renderer draws anyway. */
  const drawAgain = () => {
    const picture = last
    if (picture === undefined) return
    drawing.draw(() => drawing.commit(picture))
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
    commit(picture) {
      last = picture
      drawing.commit(picture)
      if (hasBodies) return
      hasBodies = true
      // It takes a moment, and the first picture is there sooner without it. The title shows no sky.
      setTimeout(() => {
        if (!disposed) void drawing.addBodies().then(drawAgain)
      })
    },
    start(each) {
      frame = each
      drawing.start(each)
    },
    stop() {
      frame = undefined
      drawing.stop()
    },
    draw(each) {
      drawing.draw(each)
    },
    dispose() {
      disposed = true
      drawing.dispose()
    },
  }
}

/** The scene on one graphics device. */
interface Drawing extends Omit<Renderer, 'lists'> {
  /** Make the shapes of the sky and the map. Resolves when the next picture can show them. */
  addBodies(): Promise<void>
  onLost(callback: () => void): void
}

async function createDrawing(
  canvas: HTMLCanvasElement,
  lists: Lists,
  /** Whether the sky has to be in the first picture. */
  withBodies = false
): Promise<Drawing> {
  const engine = await startWebGpu(canvas)
  const scene = createSceneContext(engine)
  const [r, g, b, a] = SKY
  scene.clearColor = { r, g, b, a }

  // The camera looks straight down, so "up" on the screen is -z.
  const camera = createBankedFreeCamera(
    { x: 0, y: CAMERA_RADIUS, z: NUDGE },
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: -1 }
  )
  camera.fov = FIELD_OF_VIEW
  camera.nearPlane = 0.1
  scene.camera = camera

  const up = createDirectionalLight([0, 1, 0], FROM_SOUTH)
  const down = createDirectionalLight([0, -1, 0], FROM_NORTH)
  const spot = createSpotLight(
    [0, CAMERA_RADIUS + SPOTLIGHT_HEIGHT, NUDGE],
    [0, -1, 0],
    LAMP_ANGLE,
    LAMP_EXPONENT,
    3.7
  )
  for (const light of [up, down, spot]) addToScene(scene, light)

  const add = (name: string, shape: Shape, material: StandardMaterialProps) => {
    const { positions, normals, indices } = shape
    const mesh = createMeshFromData(engine, name, positions, normals, indices)
    mesh.material = material
    addToScene(scene, mesh)
    return mesh
  }

  const ball = createStandardMaterial()
  ball.diffuseColor = [GREY, GREY, GREY]
  ball.specularColor = [GREY, GREY, GREY]
  ball.emissiveColor = [GREY, GREY, GREY]
  ball.alpha = BALL_OPACITY
  // The first picture says which world it is.
  const globe = add('globe', globeShape(RADIUS), ball)
  globe.renderOrder = 200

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
  lit.diffuseColor = [CELL_GREY, CELL_GREY, CELL_GREY]
  lit.specularColor = BLACK
  lit.alpha = CELL_VISITED_OPACITY
  const cells = addList('cells', triangleShape(), lit, lists.cells)
  cells.renderOrder = 201
  setThinInstanceColors(cells, lists.cells.colors)

  // The ground of a world with more than the three lamps of Home. Lite's own material cannot do that.
  const own = (
    name: string,
    vertexSource: string,
    fragmentSource: string,
    isMany: boolean
  ) =>
    createShaderMaterial({
      name,
      vertexSource,
      fragmentSource,
      attributes: ['position', 'normal'],
      uniforms: ['world', 'viewProjection', ...LIGHT_UNIFORMS],
      useThinInstanceColors: isMany,
      needAlphaBlending: true,
    })
  const groundLight = own('ground', GROUND_VERTEX, GROUND_FRAGMENT, false)
  const cellLight = own('groundCells', CELL_VERTEX, CELL_FRAGMENT, true)
  const addOwn = (name: string, { positions, normals, indices }: Shape) => {
    const mesh = createMeshFromData(engine, name, positions, normals, indices)
    addToScene(scene, mesh)
    return mesh
  }
  const ownGlobe = addOwn('ground', globeShape(RADIUS))
  ownGlobe.material = groundLight
  ownGlobe.renderOrder = 200
  const ownCells = addOwn('groundCells', triangleShape())
  ownCells.material = cellLight
  ownCells.renderOrder = 201
  setThinInstances(
    ownCells,
    lists.cells.matrices,
    lists.cells.matrices.length / 16
  )
  enableThinInstanceDynamicDrawCount(ownCells)
  setThinInstanceColors(ownCells, lists.cells.colors)

  const marked = createStandardMaterial()
  marked.diffuseColor = CRIMSON
  marked.specularColor = BLACK
  marked.emissiveColor = [CRIMSON[0] * 0.4, CRIMSON[1] * 0.4, CRIMSON[2] * 0.4]
  marked.alpha = 0.9
  const markers = addList('markers', triangleShape(), marked, lists.markers)
  markers.renderOrder = 202

  // One white material for everything that flies, and for the hud.
  const common = createStandardMaterial()
  for (const list of lists.white) addList(list.name, list.shape, common, list)
  const words = addList('words', triangleShape(), common, lists.words)
  words.renderOrder = ORDER.words
  // Without this, Lite does not look at the opacity.
  words.hasVertexAlpha = true
  setThinInstanceColors(words, lists.words.colors)

  let map: MapScene | undefined
  let shade: Mesh | undefined
  let showsBodies = false

  let sent: SpotColor | undefined
  let sentBrightness = 1
  let stands: Ground | undefined
  let frame: Frame | undefined
  let running = false
  let disposed = false
  let stopWatching = () => {}
  const makeBodies = () => {
    map = createMapScene(engine, scene, lists.map)
    const { positions, normals, indices } = globeShape(stands?.radius ?? RADIUS)
    shade = createMeshFromData(engine, 'shade', positions, normals, indices)
    shade.material = createShade()
    shade.renderOrder = ORDER.shade
    shade.scaling.set(SHADE_SIZE, SHADE_SIZE, SHADE_SIZE)
    setMeshVisible(shade, false)
    addToScene(scene, shade)
  }
  if (withBodies) makeBodies()

  // Once only: Lite calls these back in the reverse of the order in which they were added.
  onBeforeRender(scene, (milliseconds) => frame?.(milliseconds))
  await registerScene(scene)

  const stop = () => {
    frame = undefined
    running = false
    stopEngine(engine)
  }

  const shine = (
    light: typeof spot | typeof up,
    [red, green, blue]: LightColor,
    intensity: number
  ) => {
    const color: Color = [red, green, blue]
    light.specular = color
    setLightDiffuseColor(light, color)
    setLightIntensity(light, intensity)
  }
  const standOn = (ground: Ground) => {
    const { radius, light } = ground
    if (radius !== (stands?.radius ?? RADIUS)) {
      const { positions, normals, indices } = globeShape(radius)
      resizeMeshGeometry(engine, globe, positions, normals, indices)
      resizeMeshGeometry(engine, ownGlobe, positions, normals, indices)
      if (shade !== undefined) {
        resizeMeshGeometry(engine, shade, positions, normals, indices)
      }
    }
    const of = (color: LightColor) =>
      light.rig === undefined ? color : forThings({ color, intensity: 1 }).color
    shine(up, of(light.south), FROM_SOUTH * light.brightness)
    shine(down, of(light.north), FROM_NORTH * light.brightness)
    stands = ground
  }

  /** Show the other bodies. The ground, its shade and its lamps go to where the world is on the map, and back. */
  const showMap = (map: MapScene, stand?: MapStand) => {
    const { far, sun, circles } = lists.map
    const hasBodies = [...Object.values(far), sun, circles].some(
      ({ count }) => count > 0
    )
    if (!hasBodies && !showsBodies) return
    showsBodies = hasBodies
    map.commit(canvas.width / canvas.height)
    const { place, turn: turned } = stand ?? HOME
    for (const ball of [globe, shade, ownGlobe, ownCells]) {
      ball?.position.set(place.x, place.y, place.z)
      ball?.rotationQuaternion.set(turned.x, turned.y, turned.z, turned.w)
    }
    if (shade !== undefined) setMeshVisible(shade, hasBodies)
    up.direction.set(...turn(turned, 0, 1, 0))
    down.direction.set(...turn(turned, 0, -1, 0))
  }

  return {
    onLost(callback) {
      stopWatching = onEngineDeviceLost(engine, callback)
    },
    async addBodies() {
      if (map === undefined) makeBodies()
      // Else they would join the scene with the next picture, and only be in one of those after it.
      await whenSceneBuildsComplete(scene)
    },
    commit({ camera: place, spot: spotColor, ground, stand }) {
      const { rotation, distance, tilt, focus } = place
      if (ground !== stands) standOn(ground)
      const { radius } = ground
      for (const [mesh, { count }] of drawn) {
        setMeshVisible(mesh, count > 0)
        if (count > 0) setThinInstanceCount(mesh, count)
      }
      if (map !== undefined) showMap(map, stand)
      const { rig } = lists.map.ground
      const isOwn = lists.map.ground.count > 0
      const cellCount = lists.cells.count
      setMeshVisible(globe, !isOwn)
      setMeshVisible(ownGlobe, isOwn)
      setMeshVisible(ownCells, isOwn && cellCount > 0)
      if (isOwn) {
        setMeshVisible(cells, false)
        for (const material of [groundLight, cellLight]) setRig(material, rig)
        if (cellCount > 0) setThinInstanceCount(ownCells, cellCount)
        setThinInstanceColors(ownCells, lists.cells.colors)
      }
      setThinInstanceColors(cells, lists.cells.colors)
      setThinInstanceColors(words, lists.words.colors)

      const nudge = nudgeAt(distance)
      camera.position.set(...from(focus, turn(rotation, 0, distance, nudge)))
      // Without a tilt it looks at the middle of the globe.
      const [x, y, z] = turn(tilt, 0, -distance, -nudge)
      const target = turn(rotation, x, distance + y, nudge + z)
      camera.target.set(...from(focus, target))
      camera.upVector.set(...turn(rotation, ...turn(tilt, 0, 0, -1)))
      const past = showsBodies ? PAST_ALL_BODIES : radius + PAST_THE_GLOBE
      camera.farPlane = distance + past
      if (stand === undefined) {
        const lamp = distance + SPOTLIGHT_HEIGHT
        spot.range = lampRange(lamp, radius)
        spot.position.set(...turn(rotation, 0, lamp, nudge))
        spot.direction.set(...turn(rotation, 0, -1, 0))
      } else {
        const { place, lamp } = stand
        const height = lamp.length()
        spot.range = lampRange(height, radius)
        spot.position.set(place.x + lamp.x, place.y + lamp.y, place.z + lamp.z)
        spot.direction.set(-lamp.x / height, -lamp.y / height, -lamp.z / height)
      }

      const brightness = stand?.brightness ?? 1
      if (spotColor !== sent || brightness !== sentBrightness) {
        sent = spotColor
        sentBrightness = brightness
        shine(spot, spotColor.color, spotColor.intensity * brightness)
      }
    },
    start(each) {
      if (disposed) return
      frame = each
      if (running) return
      running = true
      // Its promise never settles when the first picture does not come, because of a `stop`.
      void startEngine(engine)
    },
    stop,
    draw(each) {
      if (disposed || running) return
      frame = each
      resizeEngine(engine)
      renderFrame(engine, 0)
      frame = undefined
    },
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

/** A place that is counted from another one than the middle of the scene. */
function from(
  start: SpatialPoint | undefined,
  [x, y, z]: Color
): [x: number, y: number, z: number] {
  if (start === undefined) return [x, y, z]
  return [x + start.x, y + start.y, z + start.z]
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
