import fontData from './AsteroidsFont.json'

interface Glyph {
  /** How far to move on to the next letter. */
  ha: number
  /** The outline, as `m x y`, `l x y` and `z`, with y pointing up. */
  o: string
}

const GLYPHS: Record<string, Glyph | undefined> = fontData.glyphs

/** The top of the capitals, above the line the letters stand on. */
const ASCENT = fontData.ascender

/** From the top of the capitals to the bottom of a `g`. */
export const TEXT_HEIGHT = fontData.ascender - fontData.descender

/** The space that the font leaves after a letter. */
const LETTER_GAP = 203

export interface TextPath {
  /** The `d` of an SVG path, with y pointing down from the top of the capitals. */
  d: string
  width: number
}

/** Draw words as one SVG path, in the game's own letters. */
export function textToPath(text: string): TextPath {
  let d = ''
  let x = 0
  for (const character of text) {
    const glyph = GLYPHS[character] ?? GLYPHS['?']
    if (glyph === undefined) continue

    const parts = glyph.o.split(' ')
    for (let i = 0; i < parts.length; i++) {
      const command = parts[i]
      if (command === 'z') d += 'Z'
      if (command !== 'm' && command !== 'l') continue
      const px = x + Number(parts[++i])
      const py = ASCENT - Number(parts[++i])
      d += `${command.toUpperCase()}${px} ${py}`
    }
    x += glyph.ha
  }
  return { d, width: Math.max(0, x - LETTER_GAP) }
}
