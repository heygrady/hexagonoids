/**
 * The part of the scene that only the map of the worlds shows: the other bodies, the orbits and the names. It is made when it is
 * needed for the first time, and it costs nothing while its lists are empty.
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
  BARE_BODIES,
  type BodyId,
  isBare,
  lightedAs,
  radiusOf,
  SUN_RADIUS,
  WORLD_ORDER,
} from '../worlds/solarSystem'
import { type LightColor, WORLD_LIGHTS } from '../worlds/worldLights'
import { globeShape, lumpShape } from './globe'
import type { BallInstances, ColoredInstances, MapLists } from './instances'
import { SUNLIGHT } from './lamps'
import {
  BALL_FRAGMENT,
  BALL_VERTEX,
  CIRCLE_VERTEX,
  PLAIN_FRAGMENT,
  SHADE_VERTEX,
  SIGN_VERTEX,
  SUN_FRAGMENT,
} from './mapShaders'
import { type Shape, triangleShape } from './shapes'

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

/** The other worlds are in this order: after the ships, and before the globe of the game. */
export const ORDER = { far: 190, shade: 210, circles: 211, signs: 212 }

export interface MapScene {
  /** Send the lists. `aspect` is the width of the screen, divided by its height. */
  commit(aspect: number): void
}

/** Smaller than this, a bare body is a lump of rock. */
const ROUND_FROM = 1

const shapeOf = (id: BodyId): Shape => {
  const radius = radiusOf(id)
  return isBare(id) && radius < ROUND_FROM
    ? lumpShape(radius)
    : globeShape(radius)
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
    { positions, normals, indices }: Shape,
    material: ShaderMaterial,
    list: ColoredInstances,
    order: number
  ) => {
    const mesh = createMeshFromData(engine, name, positions, normals, indices)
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
  const color = (name: string, defaultValue?: LightColor) =>
    ({ name, type: 'vec3<f32>', defaultValue }) as const
  const number = (name: string) =>
    ({ name, type: 'f32', defaultValue: 1 }) as const

  const addBall = (
    name: string,
    shape: Shape,
    list: BallInstances,
    fragmentSource: string,
    uniforms: ShaderUniformOption[]
  ) => {
    const ball = material(name, BALL_VERTEX, uniforms, {
      fragmentSource,
      attributes: ['position', 'normal'],
      // So that they hide the orbits behind them.
      depthWrite: true,
    })
    add(name, shape, ball, list, ORDER.far)
    balls.push([ball, list])
  }
  for (const id of [...WORLD_ORDER, ...BARE_BODIES]) {
    const { north, south } = WORLD_LIGHTS[lightedAs(id)]
    addBall(id, shapeOf(id), lists.far[id], BALL_FRAGMENT, [
      ...['eye', 'lamp', 'spot'].map((name) => color(name)),
      ...['range', 'strength'].map(number),
      color('north', north),
      color('south', south),
    ])
  }
  addBall('sun', globeShape(SUN_RADIUS), lists.sun, SUN_FRAGMENT, [
    color('eye'),
    color('spot', SUNLIGHT),
  ])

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
        setShaderUniform(ball, 'eye', list.eye)
        setShaderUniform(ball, 'spot', list.spot)
        if (list === lists.sun) continue
        setShaderUniform(ball, 'lamp', list.lamp)
        setShaderUniform(ball, 'range', list.range)
        setShaderUniform(ball, 'strength', list.strength)
      }
      setShaderUniform(thin, 'aspect', aspect)
    },
  }
}
