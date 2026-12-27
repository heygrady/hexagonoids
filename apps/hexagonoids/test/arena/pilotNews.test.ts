import { expect, it } from 'vite-plus/test'

import {
  gameNews,
  roundNews,
  watchNews,
} from '../../src/components/hexagonoids/arena/pilotNews'
import { act } from '../helpers/renderGame'

const at = (generations: number, average?: number) => ({ generations, average })

it('tells what the pilots have learned in each round, and in the whole game', () => {
  let progress: ReturnType<typeof at> | undefined
  const look = watchNews(() => progress)
  const round = (
    startedAt: number,
    endedAt: number | null,
    now: ReturnType<typeof at>
  ) => {
    progress = now
    act(() => look({ startedAt, endedAt }))
  }

  round(1000, null, at(100, 700))
  round(1000, null, at(110, 800))
  round(1000, 5000, at(114, 850))
  expect(roundNews()).toBe('14 new generations, AI average 700 to 850')
  // What comes while the board is open belongs to the next round.
  round(1000, 5000, at(120, 900))
  expect(roundNews()).toBe('14 new generations, AI average 700 to 850')
  round(1000, null, at(121, 900))
  round(1000, 9000, at(130, 1250))
  expect(roundNews()).toBe('16 new generations, AI average 850 to 1,250')
  expect(gameNews(at(135, 1300))).toBe(
    '35 new generations, AI average 700 to 1,300'
  )

  // Another game begins from there.
  round(20_000, null, at(140, 1300))
  round(20_000, 25_000, at(140, 1300))
  expect(roundNews()).toBeUndefined()
  expect(gameNews(at(140, 1300))).toBeUndefined()
  expect(gameNews(undefined)).toBeUndefined()
})
