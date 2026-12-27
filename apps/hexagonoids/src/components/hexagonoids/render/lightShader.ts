/**
 * The light on the ground of a world, for each point of it, and in the space of the world. In the sky and on the map all bodies have it.
 * In a game it is only for the worlds with a `rig`. The others have the lamps of Lite, which give the same light.
 *
 * Ships, rocks, shots and numbers have the lamps of Lite on every world. So no shadow falls on them, and they are easy to see in the dark.
 */

import { HALO_RINGS } from '../worlds/solarSystem'
import {
  FROM_NORTH,
  FROM_SOUTH,
  LAMP_ANGLE,
  LAMP_EXPONENT,
  SHINE,
} from './lamps'

export const float = (value: number) => value.toFixed(6)

const VECTORS = [
  'eye',
  'lamp',
  'spot',
  'axis',
  'north',
  'south',
  'middle',
  'sunWay',
  'sunlight',
  'glowWay',
  'glowNorth',
  'glowSouth',
] as const
const NUMBERS = [
  'power',
  'range',
  'strength',
  'edge',
  'bands',
  'glimmer',
  'local',
  'light',
  'rings',
] as const

/** The names and types for Lite. `moon` is the place of a moon and its radius. */
export const LIGHT_UNIFORMS = [
  ...VECTORS.map((name) => ({ name, type: 'vec3<f32>' }) as const),
  ...NUMBERS.map((name) => ({ name, type: 'f32', defaultValue: 0 }) as const),
  { name: 'moon', type: 'vec4<f32>' } as const,
]

const [a = 0, b = 0, c = 0, d = 0, e = 0] = HALO_RINGS

export const LIGHT = `
struct Light {
  flat: vec3<f32>,
  glint: vec3<f32>,
};

fn shine(light: ptr<function, Light>, normal: vec3<f32>, toEye: vec3<f32>, toLight: vec3<f32>, color: vec3<f32>) {
  let half = normalize(toEye + toLight);
  (*light).flat += color * max(0.0, dot(normal, toLight));
  (*light).glint += color * pow(max(0.0, dot(normal, half)), ${float(SHINE)});
}

// The colour of the light over a point. hueAt does the same.
fn hue(way: vec3<f32>) -> vec3<f32> {
  let latitude = asin(clamp(dot(way, shaderUniforms.axis), -1.0, 1.0)) * 0.63661977;
  if (shaderUniforms.bands > 0.0) {
    let wave = sin(latitude * 11.5 + 1.4 * sin(latitude * 4.2 + 0.6));
    return mix(shaderUniforms.south, shaderUniforms.north, smoothstep(-0.22, 0.22, wave));
  }
  let share = min(1.0, abs(latitude) * shaderUniforms.edge);
  return mix(shaderUniforms.middle, select(shaderUniforms.south, shaderUniforms.north, latitude > 0.0), share);
}

// How much of the light gets past a moon, and past the rings.
fn shadows(place: vec3<f32>) -> f32 {
  let sun = shaderUniforms.sunWay;
  var left = 1.0;
  if (shaderUniforms.moon.w > 0.0) {
    let way = shaderUniforms.moon.xyz - place;
    let along = dot(way, sun);
    let off = length(way - sun * along) / shaderUniforms.moon.w;
    if (along > 0.0) { left *= mix(0.22, 1.0, smoothstep(0.86, 1.06, off)); }
  }
  if (shaderUniforms.rings > 0.0) {
    let along = -place.y / sun.y;
    let ring = length((place + sun * along).xz);
    if (along > 0.0) {
      let line = min(min(min(abs(ring - ${float(a)}), abs(ring - ${float(b)})), min(abs(ring - ${float(c)}), abs(ring - ${float(d)}))), abs(ring - ${float(e)}));
      let band = max(step(${float(a)}, ring) * step(ring, ${float(c)}), step(${float(d)}, ring) * step(ring, ${float(e)}));
      left *= mix(0.3, 1.0 - 0.28 * band, smoothstep(0.06, 0.11, line));
    }
  }
  return left;
}

fn lightOn(place: vec3<f32>, normal: vec3<f32>) -> Light {
  let toEye = normalize(shaderUniforms.eye - place);
  var light = Light(vec3<f32>(0.0), vec3<f32>(0.0));
  let axis = shaderUniforms.axis;
  let here = hue(normal);
  shine(&light, normal, toEye, -axis, mix(shaderUniforms.south, here, shaderUniforms.local) * shaderUniforms.strength * ${float(FROM_SOUTH)});
  shine(&light, normal, toEye, axis, mix(shaderUniforms.north, here, shaderUniforms.local) * shaderUniforms.strength * ${float(FROM_NORTH)});
  let way = shaderUniforms.lamp - place;
  let toLamp = normalize(way);
  let inCone = dot(toLamp, normalize(shaderUniforms.lamp));
  if (inCone >= ${float(Math.cos(LAMP_ANGLE / 2))}) {
    let reach = max(0.0, 1.0 - length(way) / shaderUniforms.range);
    let color = mix(shaderUniforms.spot, here * shaderUniforms.power, shaderUniforms.local);
    shine(&light, normal, toEye, toLamp, color * reach * pow(inCone, ${float(LAMP_EXPONENT)}));
  }
  light.flat += here * shaderUniforms.glimmer;
  shine(&light, normal, toEye, shaderUniforms.sunWay, shaderUniforms.sunlight);
  let left = shadows(place) * shaderUniforms.light;
  light = Light(light.flat * left, light.glint * left);
  let glow = mix(shaderUniforms.glowSouth, shaderUniforms.glowNorth, smoothstep(-0.5, 0.5, normal.y));
  shine(&light, normal, toEye, shaderUniforms.glowWay, glow);
  return light;
}`
