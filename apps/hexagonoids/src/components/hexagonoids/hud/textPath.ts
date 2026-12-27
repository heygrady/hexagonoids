import { CAPITAL, glyphOf, LETTER_GAP, NARROW_ONE } from './glyphs'

export interface TextPath {
  /** The `d` of an SVG path, with y pointing down from the top of the capitals. */
  d: string
  width: number
}

/**
 * Draw words as one SVG path, in the game's own letters. With `tabular` all digits are equally wide, for numbers that stand
 * below each other or that change.
 */
export function textToPath(text: string, tabular = false): TextPath {
  let d = ''
  let x = 0
  for (const character of text) {
    if (tabular && character === '1') x += NARROW_ONE
    const { rings, advance } = glyphOf(character)
    for (const ring of rings) {
      const corners = ring.map(([px, py]) => `${x + px} ${CAPITAL - py}`)
      d += `M${corners.join('L')}Z`
    }
    x += advance
  }
  return { d, width: Math.max(0, x - LETTER_GAP) }
}
