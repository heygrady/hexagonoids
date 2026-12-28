/**
 * The other bodies of the solar system, in the sky of the game and on the map, and what else only the map shows: the orbits and the names. It
 * costs nothing while its lists are empty.
 *
 * Nothing here is lit by the lamps, which all shine on the one world that the camera looks at. The other bodies have their light in
 * their shader.
 */

import {
  addToScene,
  createMeshFromData,
  createShaderMaterial,
  type EngineContext,
  type Mesh,
  type SceneContext,
  type ShaderMaterial,
  type ShaderMaterialOptions,
  type ShaderUniformOption,
  setMeshVisible,
  setShaderUniform,
  setThinInstanceColors,
  setThinInstanceCount,
  setThinInstances,
  enableThinInstanceDynamicDrawCount,
} from '@babylonjs/lite'
import type { Quaternion, Vector3 } from '@heygrady/hexagonoids-engine'

import {
  ALL_BODIES,
  type BodyId,
  isBare,
  radiusOf,
  SUN_RADIUS,
} from '../worlds/solarSystem'
import { trailsOf } from '../worlds/trails'
import { globeShape, lumpShape } from './globe'
import type { BallInstances, ColoredInstances, MapLists } from './instances'
import { LIGHT_UNIFORMS } from './lightShader'
import {
  BALL_FRAGMENT,
  BALL_VERTEX,
  CIRCLE_VERTEX,
  PLAIN_FRAGMENT,
  SHADE_VERTEX,
  SIGN_VERTEX,
  SUN_FRAGMENT,
  THING_VERTEX,
} from './mapShaders'
import { cellMatrices, type Point, type Shape, triangleShape } from './shapes'

/** Where a world is in the scene, and how it is turned. */
export interface Placement {
  readonly place: Vector3
  readonly turn: Quaternion
}

/** The world on the map that has the real globe and the lamps. */
export interface MapStand extends Placement {
  /** Where the lamp is, from the middle of that world. */
  readonly lamp: Vector3
  /** How many times as bright as in the game that lamp is. */
  readonly brightness: number
}

const SEGMENTS = 192

function circleShape(): Shape {
  const positions: number[] = []
  const indices: number[] = []
  for (let i = 0; i <= SEGMENTS; i++) {
    const x = i / SEGMENTS
    positions.push(x, 1, 0, x, -1, 0)
    if (i === SEGMENTS) break
    const [a, b, c, d] = [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 3]
    indices.push(a, b, c, c, b, d)
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(positions.length),
    indices: new Uint32Array(indices),
  }
}

/** The shade is a little smaller than the globe, so that it hides what is behind that, and not the globe itself. */
export const SHADE_SIZE = 0.998

/** Shows none of its faces. It only hides what is behind it. */
export const createShade = (): ShaderMaterial => {
  const keep = { srcFactor: 'zero', dstFactor: 'one' } as const
  return createShaderMaterial({
    name: 'shade',
    vertexSource: SHADE_VERTEX,
    fragmentSource: PLAIN_FRAGMENT,
    attributes: ['position'],
    uniforms: ['world', 'viewProjection'],
    needAlphaBlending: true,
    blend: { color: keep, alpha: keep },
    depthWrite: true,
  })
}

/**
 * The order in which it is drawn. The globe of the game and its cells come after the other bodies, and before the circles. The words of the hud
 * are in front of all.
 */
export const ORDER = {
  shade: 180,
  far: 190,
  cells: 201,
  things: 202,
  circles: 211,
  signs: 212,
  words: 213,
}

export function setRig(material: ShaderMaterial, rig: BallInstances['rig']) {
  for (const [name, value] of Object.entries(rig)) {
    setShaderUniform(material, name, value)
  }
}

export interface MapScene {
  /** Send the lists. `aspect` is the width of the screen, divided by its height. */
  commit(aspect: number): void
}

/** Smaller than this, a bare body is a lump of rock. */
const ROUND_FROM = 1

/** A shape that says of each corner whether it is one of a lit cell. */
interface Ball extends Shape {
  uvs: Float32Array
}

/** The cells begin at the corner `from`. */
const withCells = (shape: Shape, from = shape.positions.length / 3): Ball => ({
  ...shape,
  uvs: Float32Array.from({ length: (shape.positions.length / 3) * 2 }, (_, i) =>
    i >= from * 2 ? 1 : 0
  ),
})

/** A ball, and over it the cells that are lit there. */
function shapeOf(id: BodyId): Ball {
  const radius = radiusOf(id)
  const ball =
    isBare(id) && radius < ROUND_FROM ? lumpShape(radius) : globeShape(radius)
  if (isBare(id)) return withCells(ball)
  const [positions, normals] = [[...ball.positions], [...ball.normals]]
  for (const cell of trailsOf(id)) {
    const matrices = cellMatrices(cell, radius)
    for (let i = 0; i < matrices.length; i += 16) {
      const [x, normal, z, middle] = [0, 4, 8, 12].map((column) => [
        ...matrices.subarray(i + column, i + column + 3),
      ]) as [Point, Point, Point, Point]
      const corner = (side: Point) =>
        middle.map((part, j) => part + (side[j] ?? 0))
      positions.push(...middle, ...corner(x), ...corner(z))
      normals.push(...normal, ...normal, ...normal)
    }
  }
  const shape = {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i),
  }
  return withCells(shape, ball.positions.length / 3)
}

export function createMapScene(
  engine: EngineContext,
  scene: SceneContext,
  lists: MapLists
): MapScene {
  const drawn: Array<[Mesh, ColoredInstances]> = []
  const balls: Array<[ShaderMaterial, BallInstances]> = []
  const add = (
    name: string,
    { positions, normals, indices, uvs }: Shape & Partial<Ball>,
    material: ShaderMaterial,
    list: ColoredInstances,
    order: number
  ) => {
    const mesh = createMeshFromData(
      engine,
      name,
      positions,
      normals,
      indices,
      uvs
    )
    mesh.material = material
    mesh.renderOrder = order
    setThinInstances(mesh, list.matrices, list.matrices.length / 16)
    enableThinInstanceDynamicDrawCount(mesh)
    setThinInstanceColors(mesh, list.colors)
    // Until there is a picture with the map. The list may still be that of an old one.
    setMeshVisible(mesh, false)
    addToScene(scene, mesh)
    drawn.push([mesh, list])
  }
  const material = (
    name: string,
    vertexSource: string,
    uniforms: ShaderUniformOption[] = [],
    more: Partial<ShaderMaterialOptions> = {}
  ) =>
    createShaderMaterial({
      name,
      vertexSource,
      fragmentSource: PLAIN_FRAGMENT,
      attributes: ['position'],
      uniforms: ['world', 'viewProjection', ...uniforms],
      useThinInstanceColors: true,
      needAlphaBlending: true,
      ...more,
    })
  const color = (name: string) => ({ name, type: 'vec3<f32>' }) as const
  const number = (name: string) =>
    ({ name, type: 'f32', defaultValue: 1 }) as const

  const only = { srcFactor: 'one', dstFactor: 'zero' } as const
  const addBall = (
    name: string,
    shape: Ball,
    list: BallInstances,
    fragmentSource: string,
    uniforms: ShaderUniformOption[]
  ) => {
    const ball = material(name, BALL_VERTEX, uniforms, {
      fragmentSource,
      attributes: ['position', 'normal', 'uv'],
      blend: { color: only, alpha: only },
      // So that they hide what is behind them.
      depthWrite: true,
    })
    add(name, shape, ball, list, ORDER.far)
    balls.push([ball, list])
  }
  for (const id of ALL_BODIES) {
    addBall(id, shapeOf(id), lists.far[id], BALL_FRAGMENT, LIGHT_UNIFORMS)
  }
  addBall('sun', withCells(globeShape(SUN_RADIUS)), lists.sun, SUN_FRAGMENT, [
    color('eye'),
    color('up'),
    color('spot'),
  ])

  const mapCells = material('mapCells', SIGN_VERTEX)
  add('mapCells', triangleShape(), mapCells, lists.cells, ORDER.cells)
  const mapThing = material('mapThing', THING_VERTEX, [], {
    attributes: ['position', 'normal'],
    needAlphaBlending: false,
    depthWrite: true,
  })
  for (const list of lists.things) {
    add(list.name, list.shape, mapThing, list, ORDER.things)
  }
  const thin = material('circles', CIRCLE_VERTEX, [number('aspect')], {
    backFaceCulling: false,
  })
  add('circles', circleShape(), thin, lists.circles, ORDER.circles)
  const signs = material('signs', SIGN_VERTEX)
  add('signs', triangleShape(), signs, lists.signs, ORDER.signs)

  return {
    commit(aspect) {
      for (const [mesh, { colors, count }] of drawn) {
        setMeshVisible(mesh, count > 0)
        if (count === 0) continue
        setThinInstanceCount(mesh, count)
        setThinInstanceColors(mesh, colors)
      }
      for (const [ball, list] of balls) {
        if (list.count === 0) continue
        setRig(ball, list.rig)
      }
      setShaderUniform(thin, 'aspect', aspect)
    },
  }
}
