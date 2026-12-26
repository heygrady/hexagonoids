import type { Outline } from '../types'
import fontData from './AsteroidsFont.json'

interface Glyph {
  /** How far to move on to the next letter. */
  ha: number
  /** The outline, as `m x y`, `l x y` and `z`, with y pointing up. */
  o: string
}

const GLYPHS: Record<string, Glyph | undefined> = fontData.glyphs

export type Ring = Array<[x: number, y: number]>

/** So many units are 1 in the size of a text. */
export const FONT_SIZE = fontData.resolution

/** The height of the capitals, above the line the letters stand on. All of this is in the units of the font. */
export const CAPITAL = fontData.ascender

/** From the top of the capitals to the bottom of a `g`. */
export const TEXT_HEIGHT = fontData.ascender - fontData.descender

/** The space that the font leaves after a letter. */
export const LETTER_GAP = 203

/** How thick all lines of the letters are. */
export const LETTER_LINE = 29

/** A few letters, such as the v, name a corner twice in a row, or end where they began. */
const withoutRepeats = (ring: Ring): Ring =>
  ring.filter(([x, y], i) => {
    const [lastX, lastY] = ring.at(i - 1) ?? []
    return x !== lastX || y !== lastY
  })

/** A letter of the game's own font, with y pointing up. Something it does not have is a question mark. */
export function glyphOf(character: string): { rings: Ring[]; advance: number } {
  const glyph = GLYPHS[character] ?? GLYPHS['?']
  if (glyph === undefined) throw new Error(`No glyph for ${character}`)
  const rings: Ring[] = []
  const words = glyph.o.split(' ')
  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    if (word !== 'm' && word !== 'l') continue
    if (word === 'm') rings.push([])
    rings.at(-1)?.push([Number(words[++i]), Number(words[++i])])
  }
  return { rings: rings.map(withoutRepeats), advance: glyph.ha }
}

/** The area inside a ring. Less than 0 when it goes round like a clock, as the outer rings of the font do. */
export function signedArea(ring: Outline): number {
  let sum = 0
  for (const [i, [x, y]] of ring.entries()) {
    const [px, py] = ring.at(i - 1) ?? [0, 0]
    sum += px * y - x * py
  }
  return sum / 2
}

/** A 1 is narrower than the other digits. This much is missing. */
export const NARROW_ONE = glyphOf('0').advance - glyphOf('1').advance
