/** The shaders of the other bodies, their orbits and their names. See `mapScene.ts`. */

import { CELL_VISITED_OPACITY } from '../constants'
import {
  CELL_GREY,
  FROM_NORTH,
  FROM_SOUTH,
  GREY,
  LAMP_ANGLE,
  LAMP_EXPONENT,
  SHINE,
  SKY,
} from './lamps'

const float = (value: number) => value.toFixed(6)

const OUTPUT = `
struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) color: vec4<f32>,
};`

export const PLAIN_FRAGMENT = `${OUTPUT}
@fragment fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
  return input.color;
}`

const TO_SCREEN = `shaderSystem.viewProjection * shaderSystem.world *
    mat4x4<f32>(input.world0, input.world1, input.world2, input.world3)`

/** A shape in the colour of the instance. */
export const SIGN_VERTEX = `${OUTPUT}
@vertex fn mainVertex(input: VertexInput) -> VertexOutput {
  var out: VertexOutput;
  out.position = ${TO_SCREEN} * vec4<f32>(input.position, 1.0);
  out.color = input.instanceColor;
  return out;
}`

/** Nobody sees it. It only hides what is behind it. */
export const SHADE_VERTEX = `${OUTPUT}
@vertex fn mainVertex(input: VertexInput) -> VertexOutput {
  var out: VertexOutput;
  out.position = shaderSystem.viewProjection * shaderSystem.world * vec4<f32>(input.position, 1.0);
  out.color = vec4<f32>(0.0);
  return out;
}`

/**
 * A circle whose line is equally thick on the screen everywhere, however far away it is. In the shape, x goes from 0 to 1 along the
 * line, and y is 1 on the one side of it and -1 on the other.
 *
 * A flat thing has no use for the second column of its matrix, and nothing has one for the last row. Here they hold how much of the circle
 * is left out at both ends, how thick the line is, how much it fades on its way to the other side, how much of it is lost in front
 * of its middle, and how wide it is if it is a band. See `addCircle`.
 */
export const CIRCLE_VERTEX = `${OUTPUT}
@vertex fn mainVertex(input: VertexInput) -> VertexOutput {
  var out: VertexOutput;
  let toScreen = shaderSystem.viewProjection * shaderSystem.world *
    mat4x4<f32>(vec4<f32>(input.world0.xyz, 0.0), vec4<f32>(0.0), vec4<f32>(input.world2.xyz, 0.0), input.world3);
  let angle = mix(input.world1.x, 6.2831853 - input.world1.y, input.position.x);
  let x = cos(angle);
  let z = sin(angle);
  let wide = 1.0 + input.position.y * input.world2.w;
  let here = toScreen * vec4<f32>(x * wide, 0.0, z * wide, 1.0);
  let next = toScreen * vec4<f32>(x - z * 0.01, 0.0, z + x * 0.01, 1.0);
  let screen = vec2<f32>(shaderUniforms.aspect, 1.0);
  let way = normalize((next.xy * here.w - here.xy * next.w) * screen + vec2<f32>(1e-9, 0.0));
  let aside = vec2<f32>(-way.y, way.x) * input.position.y * input.world1.z * 0.5 / screen;
  out.position = vec4<f32>(here.xy + aside * here.w, here.zw);
  let behind = smoothstep(0.85, 1.0, here.w / (toScreen * vec4<f32>(0.0, 0.0, 0.0, 1.0)).w);
  let left = (1.0 - input.world1.w * (0.5 - 0.5 * x)) * mix(1.0, behind, input.world0.w);
  out.color = vec4<f32>(input.instanceColor.rgb, input.instanceColor.a * left);
  return out;
}`

const BALL_OUTPUT = `
struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) place: vec3<f32>,
  @location(1) normal: vec3<f32>,
  /** How much one sees of the ball, and of a lit cell on it. */
  @location(2) seen: vec2<f32>,
};

/**
 * What the canvas has where there is nothing but the ball. It is no mix with what was there before, so that no body shines through a
 * nearer one. The page behind the canvas does, and the colour of the sky.
 */
fn overSky(color: vec3<f32>, opacity: f32) -> vec4<f32> {
  let sky = vec4<f32>(${SKY.map(float).join(', ')});
  return vec4<f32>(color * opacity, opacity) + sky * (1.0 - opacity);
}`

/**
 * A whole globe, with a few lit cells. The light is worked out in its own space. `uv.x` is 1 for a cell, and 0 for the ball. The colour of the
 * instance says how much one sees of the ball, and before that how much of the cells.
 */
export const BALL_VERTEX = `${BALL_OUTPUT}
@vertex fn mainVertex(input: VertexInput) -> VertexOutput {
  var out: VertexOutput;
  out.position = ${TO_SCREEN} * vec4<f32>(input.position, 1.0);
  out.place = input.position;
  out.normal = input.normal;
  out.seen = vec2<f32>(input.instanceColor.a, input.uv.x * input.instanceColor.r);
  return out;
}`

/**
 * The ground of the game, in the light that it would have there. There are many worlds to be seen at a time, and the lamps can only
 * shine on one. When the camera goes to another one, that gets the real light, and nobody should see the difference.
 *
 * The lamps are in `lamps.ts`, and this does the same sums as a plain material of Lite.
 */
export const BALL_FRAGMENT = `${BALL_OUTPUT}
struct Light {
  flat: vec3<f32>,
  glint: vec3<f32>,
};

fn shine(light: ptr<function, Light>, normal: vec3<f32>, toEye: vec3<f32>, toLight: vec3<f32>, color: vec3<f32>) {
  let half = normalize(toEye + toLight);
  (*light).flat += color * max(0.0, dot(normal, toLight));
  (*light).glint += color * pow(max(0.0, dot(normal, half)), ${float(SHINE)});
}

@fragment fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
  let normal = normalize(input.normal);
  let toEye = normalize(shaderUniforms.eye - input.place);
  var light = Light(vec3<f32>(0.0), vec3<f32>(0.0));
  shine(&light, normal, toEye, vec3<f32>(0.0, -1.0, 0.0), shaderUniforms.south * shaderUniforms.strength * ${float(FROM_SOUTH)});
  shine(&light, normal, toEye, vec3<f32>(0.0, 1.0, 0.0), shaderUniforms.north * shaderUniforms.strength * ${float(FROM_NORTH)});
  let way = shaderUniforms.lamp - input.place;
  let toLamp = normalize(way);
  let inCone = dot(toLamp, normalize(shaderUniforms.lamp));
  if (inCone >= ${float(Math.cos(LAMP_ANGLE / 2))}) {
    let reach = max(0.0, 1.0 - length(way) / shaderUniforms.range);
    shine(&light, normal, toEye, toLamp, shaderUniforms.spot * reach * pow(inCone, ${float(LAMP_EXPONENT)}));
  }
  let ground = min(vec3<f32>(1.0), light.flat * ${float(GREY)} + ${float(GREY)}) + light.glint * ${float(GREY)};
  let cell = min(vec3<f32>(1.0), light.flat * ${float(CELL_GREY)});
  // A cell in the dark is not there.
  let lit = input.seen.y * ${CELL_VISITED_OPACITY} * min(1.0, max(light.flat.r, max(light.flat.g, light.flat.b)));
  return overSky(mix(ground, cell, lit), input.seen.x);
}`

/** The sun shines by itself. Its faces are a little darker the more they turn away. */
export const SUN_FRAGMENT = `${BALL_OUTPUT}
@fragment fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
  let facing = dot(normalize(input.normal), normalize(shaderUniforms.eye));
  let glow = 0.45 + 0.55 * max(0.0, facing);
  return overSky(shaderUniforms.spot * glow, input.seen.x);
}`
