/**
 * EXPERIMENT, to be removed. The only file that knows about Babylon Lite.
 *
 * It makes the scene once. After that a frame fills arrays and moves the camera and the light, so
 * nothing is created or thrown away while the game runs.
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
  enableThinInstanceDynamicDrawCount,
  markMaterialUboDirty,
  type Mesh,
  onBeforeRender,
  registerScene,
  type StandardMaterialProps,
  setLightDiffuseColor,
  setLightIntensity,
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
} from '../../components/hexagonoids/constants'
import { globeShape } from './globe'
import { createInstances, type Instances } from './instances'
import { Vector3 } from './maths'
import {
  DIGITS,
  type ListName,
  SHAPES,
  type Shape,
  triangleShape,
} from './shapes'
import { FIELD_OF_VIEW, NUDGE, type View } from './view'

/** Room for every triangle of 170 lit cells. A busy game lights about 40. */
const MAX_CELL_TRIANGLES = 1024

const MAGENTA: [number, number, number] = [1, 0, 1]
const TEAL: [number, number, number] = [0, 1, 1]

export interface Renderer {
  /** Fill these every frame. */
  lists: Record<ListName, Instances>
  digits: Instances[]
  cells: { matrices: Float32Array; colors: Float32Array; count: number }
  /** Send what was filled in, and move the camera and the light. */
  commit(view: View, latitudeColor: LatitudeColor): void
  /** Called once a frame, with the time since the last one. */
  onFrame(callback: (milliseconds: number) => void): void
  start(): Promise<void>
  stop(): void
  dispose(): void
}

export interface LatitudeColor {
  color: [number, number, number]
  intensity: number
  /** Goes up when the colour changes, so that nothing is sent when it has not. */
  version: number
}

export async function createRenderer(
  canvas: HTMLCanvasElement,
  tinted = false
): Promise<Renderer> {
  const engine = await createEngine(canvas, {
    alphaMode: 'premultiplied',
    // Today's game draws one pixel for each CSS pixel, also on a sharp screen.
    maxDevicePixelRatio: 1,
  })
  const scene = createSceneContext(engine)
  scene.clearColor = { r: 15 / 255, g: 23 / 255, b: 41 / 255, a: 0.4 / 255 }

  // The camera looks straight down, so "up" on the screen is -z. It turns with the view.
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
    const mesh = createMeshFromData(
      engine,
      name,
      shape.positions,
      shape.normals,
      shape.indices
    )
    mesh.material = material
    addToScene(scene, mesh)
    return mesh
  }

  const grey = 0x24 / 255
  const ball = createStandardMaterial()
  ball.diffuseColor = [grey, grey, grey]
  ball.specularColor = [grey, grey, grey]
  ball.emissiveColor = [grey, grey, grey]
  ball.alpha = 0.85
  add('globe', globeShape(4.8), ball).renderOrder = 200

  const lit = createStandardMaterial()
  lit.diffuseColor = [0.6, 0.6, 0.6]
  lit.specularColor = [0, 0, 0]
  lit.alpha = CELL_VISITED_OPACITY
  const cellMesh = add('cells', triangleShape(), lit)
  cellMesh.renderOrder = 201
  const cells = {
    matrices: new Float32Array(MAX_CELL_TRIANGLES * 16),
    colors: new Float32Array(MAX_CELL_TRIANGLES * 4),
    count: 0,
  }
  setThinInstances(cellMesh, cells.matrices, MAX_CELL_TRIANGLES)
  setThinInstanceColors(cellMesh, cells.colors)
  enableThinInstanceDynamicDrawCount(cellMesh)

  // One material for everything that flies, and for the score. Today's code means to tint it by
  // latitude, but it throws that material away when the score changes. After that, ships and rocks
  // stay white, and the score is sometimes white and sometimes tinted. This is white, or with
  // `tinted` it is what the code means to do.
  const common = createStandardMaterial()
  const drawn: Array<[Mesh, Instances]> = []
  const list = (name: string, shape: Shape, capacity: number) => {
    const instances = createInstances(capacity)
    const mesh = add(name, shape, common)
    setThinInstances(mesh, instances.matrices, capacity)
    enableThinInstanceDynamicDrawCount(mesh)
    drawn.push([mesh, instances])
    return instances
  }
  const lists = Object.fromEntries(
    Object.entries(SHAPES).map(([name, shape]) => [name, list(name, shape, 64)])
  ) as Record<ListName, Instances>
  const digits = DIGITS.map(({ shape }, i) => list(`digit${i}`, shape, 16))

  let sentVersion = -1
  const turned = new Vector3()

  return {
    lists,
    digits,
    cells,
    commit(view, latitude) {
      for (const [mesh, instances] of drawn) {
        const before = mesh.thinInstances?.count ?? 0
        if (before > 0 || instances.count > 0) {
          setThinInstanceCount(mesh, instances.count)
        }
      }
      setThinInstanceCount(cellMesh, cells.count)
      setThinInstanceColors(cellMesh, cells.colors)

      const place = (x: number, y: number, z: number) => {
        turned.x = x
        turned.y = y
        turned.z = z
        return turned.applyRotationQuaternion(view.rotation)
      }
      const eye = place(0, CAMERA_RADIUS, NUDGE)
      camera.position.set(eye.x, eye.y, eye.z)
      const north = place(0, 0, -1)
      camera.upVector.set(north.x, north.y, north.z)
      const lamp = place(0, CAMERA_RADIUS + SPOTLIGHT_HEIGHT, 0)
      spot.position.set(lamp.x, lamp.y, lamp.z)
      const beam = place(0, -1, 0)
      spot.direction.set(beam.x, beam.y, beam.z)

      if (latitude.version !== sentVersion) {
        sentVersion = latitude.version
        spot.specular = latitude.color
        setLightDiffuseColor(spot, latitude.color)
        setLightIntensity(spot, latitude.intensity)
        if (tinted) {
          common.diffuseColor = latitude.color
          markMaterialUboDirty(common)
        }
      }
    },
    onFrame(callback) {
      onBeforeRender(scene, callback)
    },
    async start() {
      await registerScene(scene)
      await startEngine(engine)
    },
    stop() {
      stopEngine(engine)
    },
    dispose() {
      stopEngine(engine)
      disposeScene(scene)
      disposeEngine(engine)
    },
  }
}
