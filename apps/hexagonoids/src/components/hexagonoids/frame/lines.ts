/**
 * Words and ships in lines, for the hud. They are drawn in the scene, so the lights give them their colour, as they do
 * for the score.
 *
 * All of them are triangles in one list, each with an opacity. So any word can be drawn in any size without a shape of its
 * own.
 */

import { Vector3 } from '@heygrady/hexagonoids-engine'
import earcut from 'earcut'

import {
  CAPITAL,
  FONT_SIZE,
  glyphOf,
  LETTER_GAP,
  LETTER_LINE,
  NARROW_ONE,
  signedArea,
} from '../hud/glyphs'
import { textToPath } from '../hud/textPath'
import type { ColoredInstances } from '../render/instances'
import { SHIP_LINE, SHIP_SHAPES, type ShipLook } from '../ship/shipShapes'
import type { Outline } from '../types'
import { HALF_SCREEN, type Hud, SCORE_SIZE } from './hud'

/** Lines as triangles, with x to the right and y up. */
interface Drawing {
  /** Three corners for each triangle: a place, and which way it moves when the lines get thicker on both sides. */
  corners: Float32Array
  /** How thick the lines are. */
  line: number
}

const NUMBERS_PER_TRIANGLE = 12

/** No corner moves further than this, however sharp it is. */
const SHARPEST = 2

/** Where each corner of a ring goes when its lines get thicker. They are at the right of a ring as one goes round it. */
function thicken(ring: Outline): Outline {
  const sides = ring.map(([x, y], i) => {
    const [nextX, nextY] = ring[(i + 1) % ring.length] ?? [x, y]
    const length = Math.hypot(nextX - x, nextY - y)
    return [(y - nextY) / length, (nextX - x) / length] as const
  })
  return sides.map(([x, y], i) => {
    const [lastX, lastY] = sides.at(i - 1) ?? [x, y]
    const more = 1 / (1 + x * lastX + y * lastY)
    const [moveX, moveY] = [(x + lastX) * more, (y + lastY) * more]
    const less = Math.min(1, SHARPEST / Math.hypot(moveX, moveY))
    return [moveX * less, moveY * less]
  })
}

function draw(
  parts: ReadonlyArray<{ outline: Outline; holes: Outline[] }>,
  line: number
): Drawing {
  const corners: number[] = []
  for (const { outline, holes } of parts) {
    const inOrder = (ring: Outline, isHole: boolean) =>
      signedArea(ring) > 0 === isHole ? ring : ring.toReversed()
    const rings = [
      inOrder(outline, false),
      ...holes.map((hole) => inOrder(hole, true)),
    ]
    const places = rings.flat()
    const moves = rings.flatMap(thicken)
    const starts = rings.map((_, i) => rings.slice(0, i).flat().length).slice(1)
    const indices = earcut(places.flat(), starts)
    for (let i = 0; i < indices.length; i += 3) {
      const triangle = indices.slice(i, i + 3)
      // The front is the side from which it goes against the clock.
      const isFront = signedArea(triangle.map((j) => places[j] ?? [0, 0])) > 0
      for (const j of isFront ? triangle : triangle.toReversed()) {
        corners.push(...(places[j] ?? []), ...(moves[j] ?? []))
      }
    }
  }
  return { corners: new Float32Array(corners), line }
}

const letters = new Map<string, Drawing & { advance: number }>()
function letterOf(character: string) {
  const known = letters.get(character)
  if (known !== undefined) return known
  const { rings, advance } = glyphOf(character)
  const range = (ring: Outline, axis: 0 | 1) =>
    ring.map((corner) => corner[axis])
  const isAround = (outline: Outline, hole: Outline) =>
    ([0, 1] as const).every(
      (axis) =>
        Math.min(...range(outline, axis)) <= Math.min(...range(hole, axis)) &&
        Math.max(...range(outline, axis)) >= Math.max(...range(hole, axis))
    )
  const parts = rings
    .filter((ring) => signedArea(ring) < 0)
    .map((outline) => ({
      outline,
      holes: rings.filter(
        (ring) => signedArea(ring) > 0 && isAround(outline, ring)
      ),
    }))
  const letter = { ...draw(parts, LETTER_LINE), advance }
  letters.set(character, letter)
  return letter
}

const ships = Object.fromEntries(
  Object.entries(SHIP_SHAPES).map(([look, { outline, holes }]) => [
    look,
    draw([{ outline, holes }], SHIP_LINE),
  ])
) as Record<ShipLook, Drawing>

/** The lines are as thick as those of the score, whatever their size is. */
const LINE = (SCORE_SIZE * LETTER_LINE) / FONT_SIZE

/** On a small screen that would be too thin to see. This is in pixels. */
const THINNEST = 1.2

/** How thick the lines are on a screen of this height, in the units of the hud. */
export const lineOn = (height: number): number =>
  Math.max(LINE, (THINNEST * 2 * HALF_SCREEN) / height)

export interface LineStyle {
  /** The height of the capitals, or of the ship. */
  size: number
  opacity: number
  /** So many times as thick as the others. With 0 they are only as thick as they were drawn for this size. */
  bold?: number
}

export interface WordStyle extends LineStyle {
  /** All digits are equally wide. */
  tabular?: boolean
}

/** Draws on the hud. All places are from the middle of the screen, to the right and up. */
export interface Pen {
  /** Words whose last letter ends at `right`, on a line at `bottom`. */
  words(text: string, right: number, bottom: number, style: WordStyle): void
  /** Words whose first letter starts at `left`. */
  wordsFrom(text: string, left: number, bottom: number, style: WordStyle): void
  /** Words around `middle`. */
  wordsAround(
    text: string,
    middle: number,
    bottom: number,
    style: WordStyle
  ): void
  /** A ship around a place, with its nose to the right or up. */
  ship(
    look: ShipLook,
    x: number,
    y: number,
    style: LineStyle & { isUpright?: boolean }
  ): void
  /** A filled axis-aligned rectangle whose bottom-left corner is at (`x`, `y`). */
  rect(
    x: number,
    y: number,
    width: number,
    height: number,
    opacity: number
  ): void
}

/** From wing to wing of the widest ship, in the units that all of them are drawn in. */
export const SHIP_HEIGHT = 76

export function createPen(
  list: ColoredInstances,
  { turned, middle, focus }: Hud,
  /** How high the screen is, in pixels. */
  height: number,
  /** Fades all that it draws. */
  strength = 1
): Pen {
  const right = new Vector3(-1, 0, 0).applyRotationQuaternion(turned)
  const up = new Vector3(0, 0, -1).applyRotationQuaternion(turned)
  const front = new Vector3(0, 1, 0).applyRotationQuaternion(turned)
  const origin = middle.applyRotationQuaternion(turned)
  if (focus !== undefined) {
    origin.addInPlace(new Vector3(focus.x, focus.y, focus.z))
  }
  const line = lineOn(height)

  const add = (
    { corners, line: drawn }: Drawing,
    x: number,
    y: number,
    scale: number,
    { opacity, bold = 1 }: LineStyle,
    /** Which way its x and its y go. */
    [ahead, aside] = [right, up]
  ) => {
    const { matrices: m, colors } = list
    const more = Math.max(0, (line * bold) / scale - drawn) / 2
    if ((list.count + corners.length / NUMBERS_PER_TRIANGLE) * 16 > m.length) {
      return
    }
    for (let i = 0; i < corners.length; i += NUMBERS_PER_TRIANGLE) {
      const at = (corner: number) =>
        scale * ((corners[corner] ?? 0) + more * (corners[corner + 2] ?? 0))
      const [ax, ay] = [at(i), at(i + 1)]
      const [bx, by] = [at(i + 4) - ax, at(i + 5) - ay]
      const [cx, cy] = [at(i + 8) - ax, at(i + 9) - ay]
      const o = list.count * 16
      m[o] = ahead.x * bx + aside.x * by
      m[o + 1] = ahead.y * bx + aside.y * by
      m[o + 2] = ahead.z * bx + aside.z * by
      m[o + 3] = 0
      m[o + 4] = front.x
      m[o + 5] = front.y
      m[o + 6] = front.z
      m[o + 7] = 0
      m[o + 8] = ahead.x * cx + aside.x * cy
      m[o + 9] = ahead.y * cx + aside.y * cy
      m[o + 10] = ahead.z * cx + aside.z * cy
      m[o + 11] = 0
      m[o + 12] =
        origin.x + right.x * x + up.x * y + ahead.x * ax + aside.x * ay
      m[o + 13] =
        origin.y + right.y * x + up.y * y + ahead.y * ax + aside.y * ay
      m[o + 14] =
        origin.z + right.z * x + up.z * y + ahead.z * ax + aside.z * ay
      m[o + 15] = 1
      colors[list.count * 4 + 3] = opacity * strength
      list.count++
    }
  }

  const words: Pen['words'] = (text, end, bottom, style) => {
    const scale = style.size / CAPITAL
    let x = end + LETTER_GAP * scale
    for (const character of [...text].toReversed()) {
      const letter = letterOf(character)
      x -= letter.advance * scale
      add(letter, x, bottom, scale, style)
      if (style.tabular && character === '1') x -= NARROW_ONE * scale
    }
  }

  const widthOf = (text: string, { size, tabular }: WordStyle) =>
    (textToPath(text, tabular).width * size) / CAPITAL

  return {
    words,
    wordsFrom(text, left, bottom, style) {
      words(text, left + widthOf(text, style), bottom, style)
    },
    wordsAround(text, middle, bottom, style) {
      words(text, middle + widthOf(text, style) / 2, bottom, style)
    },
    ship(look, x, y, { isUpright, ...style }) {
      const scale = style.size / SHIP_HEIGHT
      const left = right.scale(-1)
      add(ships[look], x, y, scale, style, isUpright ? [up, left] : undefined)
    },
    rect(x, y, width, height, opacity) {
      if (width <= 0 || height <= 0 || opacity <= 0) return
      const { matrices: m, colors } = list
      if ((list.count + 2) * 16 > m.length) return
      const emit = (
        ax: number,
        ay: number,
        bx: number,
        by: number,
        cx: number,
        cy: number
      ) => {
        const o = list.count * 16
        m[o] = right.x * bx + up.x * by
        m[o + 1] = right.y * bx + up.y * by
        m[o + 2] = right.z * bx + up.z * by
        m[o + 3] = 0
        m[o + 4] = front.x
        m[o + 5] = front.y
        m[o + 6] = front.z
        m[o + 7] = 0
        m[o + 8] = right.x * cx + up.x * cy
        m[o + 9] = right.y * cx + up.y * cy
        m[o + 10] = right.z * cx + up.z * cy
        m[o + 11] = 0
        m[o + 12] = origin.x + right.x * ax + up.x * ay
        m[o + 13] = origin.y + right.y * ax + up.y * ay
        m[o + 14] = origin.z + right.z * ax + up.z * ay
        m[o + 15] = 1
        colors[list.count * 4 + 3] = opacity * strength
        list.count++
      }
      // Two front-facing triangles covering [x, x+width] × [y, y+height]
      emit(x, y, width, 0, width, height)
      emit(x, y, width, height, 0, height)
    },
  }
}
