/** The shaders of the other bodies, their orbits and their names. See `mapScene.ts`. */

import { CELL_VISITED_OPACITY } from '../constants'
import { SUN_RADIUS } from '../worlds/solarSystem'
import { BALL_OPACITY, CELL_GREY, GREY, SKY } from './lamps'
import { float, LIGHT } from './lightShader'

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

/** An ambient map rock or ship coloured per planet and latitude with gentle 3D shading. */
export const THING_VERTEX = `${OUTPUT}
@vertex fn mainVertex(input: VertexInput) -> VertexOutput {
  var out: VertexOutput;
  let instance = mat4x4<f32>(input.world0, input.world1, input.world2, input.world3);
  out.position = shaderSystem.viewProjection * shaderSystem.world * instance * vec4<f32>(input.position, 1.0);
  let normal = normalize((instance * vec4<f32>(input.normal, 0.0)).xyz);
  let shade = 0.65 + 0.35 * abs(normal.y);
  out.color = vec4<f32>(input.instanceColor.rgb * shade, input.instanceColor.a);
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

const GROUND = `min(vec3<f32>(1.0), light.flat * ${float(GREY)} + ${float(GREY)}) + light.glint * ${float(GREY)}`
const CELL = `min(vec3<f32>(1.0), light.flat * ${float(CELL_GREY)})`
/** A cell in the dark is not there. */
const CELL_SEEN = `${CELL_VISITED_OPACITY} * min(1.0, max(light.flat.r, max(light.flat.g, light.flat.b)))`

/**
 * The ground of the game, in the light that it would have there. There are many worlds to be seen at a time, and the lamps can only
 * shine on one. When the camera goes to another one, that gets the real light, and nobody should see the difference.
 *
 * The lamps are in `lamps.ts`, and this does the same sums as a plain material of Lite.
 */
export const BALL_FRAGMENT = `${BALL_OUTPUT}
${LIGHT}
@fragment fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
  let light = lightOn(input.place, normalize(input.normal));
  return overSky(mix(${GROUND}, ${CELL}, input.seen.y * ${CELL_SEEN}), input.seen.x);
}`

/** The same for the world that one plays on. */
export const GROUND_VERTEX = `${BALL_OUTPUT}
@vertex fn mainVertex(input: VertexInput) -> VertexOutput {
  var out: VertexOutput;
  out.position = shaderSystem.viewProjection * shaderSystem.world * vec4<f32>(input.position, 1.0);
  out.place = input.position;
  out.normal = input.normal;
  out.seen = vec2<f32>(1.0, 0.0);
  return out;
}`
export const GROUND_FRAGMENT = `${BALL_OUTPUT}
${LIGHT}
@fragment fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
  let light = lightOn(input.place, normalize(input.normal));
  return vec4<f32>(${GROUND}, ${float(BALL_OPACITY)});
}`

/** And its cells. */
export const CELL_VERTEX = `${BALL_OUTPUT}
@vertex fn mainVertex(input: VertexInput) -> VertexOutput {
  var out: VertexOutput;
  let place = mat4x4<f32>(input.world0, input.world1, input.world2, input.world3) * vec4<f32>(input.position, 1.0);
  out.position = shaderSystem.viewProjection * shaderSystem.world * place;
  out.place = place.xyz;
  out.normal = input.world1.xyz;
  out.seen = vec2<f32>(0.0, input.instanceColor.a);
  return out;
}`
export const CELL_FRAGMENT = `${BALL_OUTPUT}
${LIGHT}
@fragment fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
  let light = lightOn(input.place, normalize(input.normal));
  return vec4<f32>(${CELL}, input.seen.y * ${CELL_SEEN});
}`

/** The sun shines by itself: yellow at the top of the screen and pink at the bottom, with gaps that get wider. */
export const SUN_FRAGMENT = `${BALL_OUTPUT}
@fragment fn mainFragment(input: VertexOutput) -> @location(0) vec4<f32> {
  let eye = normalize(shaderUniforms.eye);
  let up = normalize(shaderUniforms.up - eye * dot(shaderUniforms.up, eye));
  let down = 0.5 - 0.5 * dot(input.place, up) / ${float(SUN_RADIUS)};
  let color = mix(vec3<f32>(1.0, 0.86, 0.18), vec3<f32>(1.0, 0.1, 0.5), smoothstep(0.25, 0.9, down));
  let stripe = (down - 0.44) * 11.0;
  let gap = 0.14 + 0.085 * floor(stripe);
  let edge = fwidth(stripe);
  let isThere = select(smoothstep(gap - edge, gap + edge, fract(stripe)), 1.0, stripe < 0.0);
  return overSky(color * shaderUniforms.spot, input.seen.x * isThere);
}`
