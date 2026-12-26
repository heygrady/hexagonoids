import { expect, it } from 'vite-plus/test'
import { TEXT_HEIGHT } from '../../src/components/hexagonoids/hud/glyphs'
import { textToPath } from '../../src/components/hexagonoids/hud/textPath'

it('turns the outlines upside down, with y going down the page', () => {
  // The font draws an L from the top left (0, 1042) down to the base line at 0.
  const { d, width } = textToPath('L')
  expect(d).toContain('M0 1042')
  expect(d).toContain('L0 0')
  expect(width).toBeLessThan(TEXT_HEIGHT)
})

it('puts letters side by side', () => {
  const one = textToPath('O')
  const two = textToPath('OO')
  expect(two.width).toBeGreaterThan(one.width * 2)
  expect(two.d.startsWith(one.d)).toBe(true)
})

it('draws a question mark for a letter that the font does not have', () => {
  expect(textToPath('é')).toEqual(textToPath('?'))
})

it('can give every digit the same width, and moves a 1 to the right of its place', () => {
  const [one, eight] = ['1', '8'].map((digit) => textToPath(digit, true))
  expect(one?.width).toBe(eight?.width)
  expect(textToPath('1').width).toBeLessThan(one?.width ?? 0)
  expect(textToPath('8')).toEqual(eight)
})
