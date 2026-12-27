/**
 * The part of the scene that only the map of the worlds shows: the other worlds, their orbits and their names. It is made when it is
 * needed for the first time, and it costs nothing while its lists are empty.
 *
 * Nothing here is lit by the lamps, which all shine on the one world that the camera looks at.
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
  setMeshVisible,
  setShaderUniform,
  setThinInstanceColors,
  setThinInstances,
  enableThinInstanceDynamicDrawCount,
} from '@babylonjs/lite'
import {
  Quaternion,
  Vector3,
  type World,
  worldOf,
} from '@heygrady/hexagonoids-engine'

import { SPOTLIGHT_HEIGHT } from '../constants'
import { placeOf, SUN_RADIUS, turnOf, WORLD_ORDER } from '../worlds/solarSystem'
import { WORLD_LIGHTS } from '../worlds/worldLights'
import {
  globeDistance,
  MAP_BRIGHTNESS,
  MAP_ROTATION,
  mapDistance,
  mapLampOver,
} from './camera'
import { globeShape } from './globe'
import type { ColoredInstances, MapLists } from './instances'
import { ballInItsLight, colorOfLatitude, sunColors, SUNLIGHT } from './lamps'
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

const OUTPUT = `
struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) color: vec4<f32>,
};`

const FRAGMENT = `${OUTPUT}
@fragment fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
  return input.color;
}`

const TO_SCREEN = `shaderSystem.viewProjection * shaderSystem.world *
    mat4x4<f32>(input.world0, input.world1, input.world2, input.world3)`

/** A shape in its own colours, or in that of the instance. */
const plainShader = (color: string) => `${OUTPUT}
@vertex fn mainVertex(input: VertexInput) -> VertexOutput {
  var out: VertexOutput;
  out.position = ${TO_SCREEN} * vec4<f32>(input.position, 1.0);
  out.color = ${color};
  return out;
}`

/**
 * A circle whose line is equally thick on the screen everywhere, however far away it is. In the shape, x goes from 0 to 1 along the
 * line, and y is 1 on the one side of it and -1 on the other.
 *
 * A flat thing has no use for the second column of its matrix. Here that holds how much of the circle is left out at both ends, how thick
 * the line is, and how much it fades on its way to the other side. See `addCircle`.
 */
const CIRCLE_SHADER = `${OUTPUT}
@vertex fn mainVertex(input: VertexInput) -> VertexOutput {
  var out: VertexOutput;
  let toScreen = ${TO_SCREEN};
  let angle = mix(input.world1.x, 6.2831853 - input.world1.y, input.position.x);
  let x = cos(angle);
  let z = sin(angle);
  let here = toScreen * vec4<f32>(x, 0.0, z, 1.0);
  let next = toScreen * vec4<f32>(x - z * 0.01, 0.0, z + x * 0.01, 1.0);
  let screen = vec2<f32>(shaderUniforms.aspect, 1.0);
  let way = normalize((next.xy * here.w - here.xy * next.w) * screen + vec2<f32>(1e-9, 0.0));
  let aside = vec2<f32>(-way.y, way.x) * input.position.y * input.world1.z * 0.5 / screen;
  out.position = vec4<f32>(here.xy + aside * here.w, here.zw);
  let left = 1.0 - input.world1.w * (0.5 - 0.5 * x);
  out.color = vec4<f32>(input.instanceColor.rgb, input.instanceColor.a * left);
  return out;
}`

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
    vertexSource: `${OUTPUT}
@vertex fn mainVertex(input: VertexInput) -> VertexOutput {
  var out: VertexOutput;
  out.position = shaderSystem.viewProjection * shaderSystem.world * vec4<f32>(input.position, 1.0);
  out.color = vec4<f32>(0.0);
  return out;
}`,
    fragmentSource: FRAGMENT,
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
  /** Everything with a list, for the renderer to draw as it draws the rest. */
  readonly drawn: ReadonlyArray<readonly [Mesh, ColoredInstances]>
  /** The width of the screen, divided by its height. */
  setAspect(aspect: number): void
}

/** A world as it looks from the camera of the map. */
function colorsOnMap(world: World, shape: Shape): Float32Array {
  const { x, y, z, w } = turnOf(world.id)
  const back = new Quaternion(-x, -y, -z, w)
  const camera = Vector3.Up().applyRotationQuaternion(
    back.multiply(MAP_ROTATION)
  )
  const over = mapLampOver(placeOf(world.id)).applyRotationQuaternion(back)
  const light = WORLD_LIGHTS[world.id]
  const { color, intensity } = colorOfLatitude(
    light,
    (Math.asin(over.y) * 180) / Math.PI
  )
  return ballInItsLight(shape, world.radius, light, {
    spot: { color, intensity: intensity * MAP_BRIGHTNESS },
    eye: camera.scale(mapDistance(world)),
    lamp: over.scale(globeDistance(world, 1) + SPOTLIGHT_HEIGHT),
  })
}

export function createMapScene(
  engine: EngineContext,
  scene: SceneContext,
  lists: MapLists
): MapScene {
  const drawn: Array<[Mesh, ColoredInstances]> = []
  const add = (
    name: string,
    { positions, normals, indices }: Shape,
    material: ShaderMaterial,
    list: ColoredInstances,
    order: number,
    colors?: Float32Array
  ) => {
    const mesh = createMeshFromData(
      engine,
      name,
      positions,
      normals,
      indices,
      undefined,
      undefined,
      undefined,
      colors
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
    attributes: Array<'position' | 'color'>,
    more: Partial<ShaderMaterialOptions> = {}
  ) =>
    createShaderMaterial({
      name,
      vertexSource,
      fragmentSource: FRAGMENT,
      attributes,
      uniforms: ['world', 'viewProjection'],
      useThinInstanceColors: true,
      needAlphaBlending: true,
      ...more,
    })

  const balls = material(
    'balls',
    plainShader('input.color * input.instanceColor'),
    ['position', 'color'],
    // So that they hide the orbits behind them.
    { depthWrite: true }
  )
  for (const id of WORLD_ORDER) {
    const world = worldOf(id)
    const shape = globeShape(world.radius)
    const colors = colorsOnMap(world, shape)
    add(id, shape, balls, lists.far[id], ORDER.far, colors)
  }
  const sun = globeShape(SUN_RADIUS)
  const glow = sunColors(sun, SUNLIGHT, MAP_ROTATION)
  add('sun', sun, balls, lists.sun, ORDER.far, glow)

  const thin = material('circles', CIRCLE_SHADER, ['position'], {
    uniforms: [
      'world',
      'viewProjection',
      { name: 'aspect', type: 'f32', defaultValue: 1 },
    ],
    backFaceCulling: false,
  })
  add('circles', circleShape(), thin, lists.circles, ORDER.circles)
  const signs = material('signs', plainShader('input.instanceColor'), [
    'position',
  ])
  add('signs', triangleShape(), signs, lists.signs, ORDER.signs)

  return {
    drawn,
    setAspect(aspect) {
      setShaderUniform(thin, 'aspect', aspect)
    },
  }
}
