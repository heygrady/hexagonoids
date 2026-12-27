import { Quaternion, Vector3 } from '@heygrady/hexagonoids-engine'
import { expect, it } from 'vite-plus/test'

import { HALF_SCREEN } from '../../src/components/hexagonoids/frame/hud'
import {
  createPen,
  type LineStyle,
  type Pen,
} from '../../src/components/hexagonoids/frame/lines'
import fontData from '../../src/components/hexagonoids/hud/AsteroidsFont.json'
import {
  CAPITAL,
  glyphOf,
  LETTER_GAP,
  LETTER_LINE,
  signedArea,
} from '../../src/components/hexagonoids/hud/glyphs'
import { createLists } from '../../src/components/hexagonoids/render/instances'
import { SHIP_SHAPES } from '../../src/components/hexagonoids/ship/shipShapes'

const middle = new Vector3(0.1, 2, 0.3)
/** So large that no line has to be thicker than the font has it. */
const LARGE: LineStyle = { size: 0.5, opacity: 1 }

type Corner = [x: number, y: number]

/** The triangles on the screen, with x to the right and y up. All must face the camera. */
function drawn(
  draw: (pen: Pen) => void,
  { height = 720, turned = Quaternion.Identity(), strength = 1 } = {}
) {
  const { words } = createLists()
  draw(createPen(words, { turned, middle }, height, strength))
  const back = new Quaternion(-turned.x, -turned.y, -turned.z, turned.w)
  const triangles = Array.from({ length: words.count }, (_, i) => {
    const m = words.matrices.subarray(i * 16, i * 16 + 16)
    // One corner is where the matrix puts the middle. The others are its first and its third column away.
    return [
      [0, 0, 0],
      [m[0], m[1], m[2]],
      [m[8], m[9], m[10]],
    ].map(([right = 0, up = 0, front = 0]): Corner => {
      const [x = 0, y = 0, z = 0] = m.subarray(12)
      const corner = new Vector3(x + right, y + up, z + front)
        .applyRotationQuaternion(back)
        .subtract(middle)
      expect(corner.y).toBeCloseTo(0)
      return [-corner.x, -corner.z]
    })
  })
  const corners = triangles.flat()
  const range = (axis: 0 | 1) => {
    const all = corners.map((corner) => corner[axis])
    return [Math.min(...all), Math.max(...all)] as const
  }
  return {
    count: words.count,
    colors: words.colors,
    areas: triangles.map(signedArea),
    area: triangles.map(signedArea).reduce((sum, area) => sum + area, 0),
    x: range(0),
    y: range(1),
  }
}

it('ends words at the right, on their line, as high as they should be', () => {
  for (const size of [0.02, 0.1]) {
    const { x, y } = drawn((pen) =>
      pen.words('Round 380', 0.7, -0.2, { size, opacity: 1 })
    )
    // Thin lines are drawn thicker, to both sides.
    const line = 0.003
    expect(Math.abs(x[1] - 0.7)).toBeLessThan(line)
    expect(Math.abs(y[0] + 0.2)).toBeLessThan(line)
    expect(Math.abs(y[1] + 0.2 - size)).toBeLessThan(line)
    expect(x[0]).toBeLessThan(0.7 - size * 4)
  }
})

it.each(Object.keys(fontData.glyphs).filter((letter) => letter !== ' '))(
  'fills all of a letter, and nothing else: %s',
  (letter) => {
    const { area, areas, x } = drawn((pen) => pen.words(letter, 0, 0, LARGE))
    const { rings, advance } = glyphOf(letter)
    const scale = LARGE.size / CAPITAL
    expect(Math.min(...areas)).toBeGreaterThan(-1e-9)
    // The letters are lines of 29 units, so a filled hole would be much more than this.
    const outer = Math.max(...rings.map((ring) => Math.abs(signedArea(ring))))
    const rest = rings.reduce((sum, ring) => {
      const size = Math.abs(signedArea(ring))
      return size === outer || !isInside(rings, ring) ? sum + size : sum - size
    }, 0)
    expect(area / scale ** 2 / rest).toBeCloseTo(1, 2)
    expect(x[0]).toBeGreaterThan(-(advance - LETTER_GAP + 60) * scale)
  }
)

/** Whether another ring is all round this one. */
function isInside(rings: Corner[][], ring: Corner[]): boolean {
  const range = (corners: Corner[], axis: 0 | 1) => {
    const all = corners.map((corner) => corner[axis])
    return [Math.min(...all), Math.max(...all)] as const
  }
  return rings.some(
    (other) =>
      other !== ring &&
      ([0, 1] as const).every((axis) => {
        const [from, to] = range(other, axis)
        const [least, most] = range(ring, axis)
        return from < least && most < to
      })
  )
}

it('starts words at the left where they should start', () => {
  for (const tabular of [false, true]) {
    const { x } = drawn((pen) =>
      pen.wordsFrom('80', -0.5, 0, { ...LARGE, tabular })
    )
    const other = drawn((pen) => pen.words('80', x[1], 0, LARGE)).x
    expect(x[0]).toBeCloseTo(-0.5, 2)
    expect(other[0]).toBeCloseTo(x[0], 1)
  }
})

it('gives a 1 as much room as an 8 in a table', () => {
  const left = (text: string, tabular: boolean) =>
    drawn((pen) => pen.words(text, 0, 0, { ...LARGE, tabular })).x[0]
  expect(left('811', true)).toBeCloseTo(left('888', true))
  expect(left('811', false)).toBeGreaterThan(left('888', false) + 0.1)
})

it('makes lines thicker where they would be too thin, and for a bold line', () => {
  const small: LineStyle = { size: 0.03, opacity: 1 }
  const area = (style: LineStyle, height = 720) =>
    drawn((pen) => pen.words('0', 0, 0, style), { height }).area
  const { rings } = glyphOf('0')
  const [outer = [], inner = []] = rings
  const middleLine =
    Math.abs(signedArea(outer) + signedArea(inner)) / LETTER_LINE
  /** How thick a line is on the screen, in pixels. */
  const pixels = (style: LineStyle, height = 720) =>
    ((area(style, height) / (middleLine * (style.size / CAPITAL))) * height) /
    (2 * HALF_SCREEN)
  expect(pixels(small)).toBeCloseTo(1.65, 1)
  expect(pixels(small, 211)).toBeCloseTo(1.2, 1)
  expect(pixels({ ...small, bold: 1.5 })).toBeCloseTo(1.65 * 1.5, 1)
  // As thick as the font has them for this size, on any screen.
  for (const height of [720, 211]) {
    const own = (LETTER_LINE * small.size * height) / CAPITAL / 2 / HALF_SCREEN
    expect(pixels({ ...small, bold: 0 }, height)).toBeCloseTo(own, 2)
  }
})

it('draws every kind of ship round its place, with its nose to the right', () => {
  for (const look of Object.keys(SHIP_SHAPES) as Array<
    keyof typeof SHIP_SHAPES
  >) {
    const { count, x, y } = drawn((pen) =>
      pen.ship(look, 0.5, 0.1, { size: 0.1, opacity: 1 })
    )
    expect(count).toBeGreaterThan(0)
    expect(x[1] - 0.5).toBeGreaterThan(0.03)
    expect(x[1] - 0.5).toBeLessThan(0.09)
    expect(y[0] + y[1]).toBeCloseTo(0.2)
    expect(y[1] - y[0]).toBeLessThan(0.11)
  }
})

it('can turn a ship so that its nose is up', () => {
  const style = { size: 0.1, opacity: 1 }
  const flat = drawn((pen) => pen.ship('player', 0, 0, style))
  const { x, y, area } = drawn((pen) =>
    pen.ship('player', 0.5, 0.1, { ...style, isUpright: true })
  )
  expect(area).toBeCloseTo(flat.area)
  expect([y[0] - 0.1, y[1] - 0.1]).toEqual([
    expect.closeTo(flat.x[0]),
    expect.closeTo(flat.x[1]),
  ])
  expect([0.5 - x[1], 0.5 - x[0]]).toEqual([
    expect.closeTo(flat.y[0]),
    expect.closeTo(flat.y[1]),
  ])
})

it('fades all that it draws together', () => {
  const { colors, count } = drawn(
    (pen) => {
      pen.words('8', 0, 0, { size: 0.1, opacity: 1 })
      pen.ship('player', 0, 0, { size: 0.1, opacity: 0.5 })
    },
    { strength: 0.5 }
  )
  const opacities = Array.from({ length: count }, (_, i) => colors[i * 4 + 3])
  expect(new Set(opacities)).toEqual(new Set([0.5, 0.25]))
})

it('gives each triangle its opacity, and turns all with the camera', () => {
  const draw = (pen: Pen) => {
    pen.words('8', 0, 0, { size: 0.1, opacity: 0.5 })
    pen.ship('player', 0, 0, { size: 0.1, opacity: 0.25 })
  }
  const straight = drawn(draw)
  const opacities = Array.from(
    { length: straight.count },
    (_, i) => straight.colors[i * 4 + 3]
  )
  expect(new Set(opacities)).toEqual(new Set([0.5, 0.25]))
  expect(opacities).toEqual(opacities.toSorted().toReversed())

  const turned = Quaternion.RotationAxis(new Vector3(0.6, 0, 0.8), 1.2)
  const other = drawn(draw, { turned })
  expect(other.area).toBeCloseTo(straight.area)
  expect(other.x[0]).toBeCloseTo(straight.x[0])
})

it('leaves out what does not fit', () => {
  const { count } = drawn((pen) => {
    for (let i = 0; i < 200; i++) pen.words('88888888', 0, 0, LARGE)
  })
  expect(count).toBeLessThanOrEqual(createLists().words.matrices.length / 16)
  expect(count).toBeGreaterThan(2900)
})
