import type { Mover } from '@heygrady/tictactoe-environment'
import { describe, expect, it } from 'vite-plus/test'

import { playoff } from '../src/playoff.js'

/** Takes any free square. */
const anySquare: Mover = ({ free }) => free

type Position = Parameters<Mover>[0]

/** Tries out every game that can follow, so it never loses. */
const known = new Map<Position, number>()
const valueOf = (position: Position): number => {
  if (position.result !== undefined) return position.result * position.player
  let value = known.get(position)
  if (value === undefined) {
    value = Math.max(...position.free.map((square) => after(position, square)))
    known.set(position, value)
  }
  return value
}
const after = ({ next }: Position, square: number): number => {
  const following = next[square]
  if (following === undefined) throw new Error('That square is taken')
  return -valueOf(following)
}
const perfect: Mover = (position) =>
  position.free.filter(
    (square) => after(position, square) === valueOf(position)
  )

describe('playoff', () => {
  it('picks the player that never loses, wherever it sits', () => {
    expect(playoff([anySquare, perfect, anySquare], 'a')).toBe(1)
    expect(playoff([perfect, anySquare], 'b')).toBe(0)
  })
})
