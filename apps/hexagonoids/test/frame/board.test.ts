import {
  createGame,
  killPlayer,
  Quaternion,
  startArena,
  Vector3,
} from '@heygrady/hexagonoids-engine'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import {
  BOARD_MS,
  CRASH_MS,
} from '../../src/components/hexagonoids/arena/roundFlow'
import { DEFAULT_PLAYER_ID } from '../../src/components/hexagonoids/constants'
import { createBoard } from '../../src/components/hexagonoids/frame/board'
import { HALF_SCREEN } from '../../src/components/hexagonoids/frame/hud'
import {
  createPen,
  type LineStyle,
  type Pen,
} from '../../src/components/hexagonoids/frame/lines'
import {
  clearLeague,
  sendEnvoys,
} from '../../src/components/hexagonoids/league/league'
import { createLists } from '../../src/components/hexagonoids/render/instances'

beforeEach(clearLeague)

const FRAME = 16

interface Drawn extends LineStyle {
  /** The words, or the look of the ship. */
  what: string
  x: number
  bottom: number
}

/** A round of the arena, and its board on a screen of so many pixels in height. */
function start({ opponents = 4, height = 720, glides = true } = {}) {
  const { state, rng } = createGame({ seed: 'board' })
  startArena(state, DEFAULT_PLAYER_ID, opponents, rng)
  const board = createBoard()
  const notes = {
    news: undefined as string | undefined,
    isCampaign: false,
    glides,
    isCovered: false,
    isAway: false,
  }
  const players = [...state.players.values()]
  for (const player of players) player.alive = true

  /** The lines of the next picture. */
  const draw = (milliseconds = FRAME) => {
    state.now += milliseconds
    const words: Drawn[] = []
    const ships: Drawn[] = []
    const labels: Drawn[] = []
    const pen: Pen = {
      words: (what, x, bottom, style) =>
        words.push({ what, x, bottom, ...style }),
      wordsFrom: (what, x, bottom, style) =>
        labels.push({ what, x, bottom, ...style }),
      wordsAround: () => {},
      ship: (what, x, y, style) =>
        ships.push({ what, x, bottom: y - style.size / 2, ...style }),
    }
    board.fill(pen, state, { ...notes, height, milliseconds })
    return { words, ships, labels }
  }
  /** Go on in pictures, and give the last one. */
  const wait = (milliseconds: number) => {
    for (let time = FRAME; time < milliseconds; time += FRAME) draw()
    return draw()
  }
  return {
    board,
    notes,
    state,
    draw,
    wait,
    /** Give points to the player and then to the opponents. */
    score: (...points: number[]) => {
      for (const [i, player] of players.entries()) {
        player.score = points[i] ?? 0
        player.roundPoints = player.score
      }
    },
    away: (index: number) => {
      const player = players[index]
      if (player !== undefined) player.alive = false
    },
    endRound: () => {
      const player = players[0]
      if (player === undefined) throw new Error('No player')
      player.lives = 0
      killPlayer(state, player.id)
    },
  }
}

/** How far from the top of the screen, in percent of its height. */
const fromTop = (y: number) => ((HALF_SCREEN - y) / HALF_SCREEN) * 50
const whats = (drawn: Drawn[]) => drawn.map(({ what }) => what)

it('has the points of the opponents at the right, one below the other', () => {
  const { score, draw } = start()
  score(700, 50, 1200, 0, 11_450)
  const { words, ships } = draw()
  expect(whats(words)).toEqual(['50', '1200', '0', '11450'])
  expect(new Set(words.map(({ x }) => x)).size).toBe(1)
  expect(new Set(ships.map(({ x }) => x)).size).toBe(1)
  expect(ships[0]?.x).toBeLessThan((words[0]?.x ?? 0) - 0.1)
  expect(words.map(({ bottom }) => bottom)).toEqual(
    words.map(({ bottom }) => bottom).toSorted((a, b) => b - a)
  )
  expect(new Set(whats(ships)).has('player')).toBe(false)
})

it('dims the line of a ship that is away, and only that', () => {
  const { away, draw } = start()
  away(2)
  const { words, ships } = draw()
  const [first = 0, second = 0, ...others] = words.map((word) => word.opacity)
  expect(second).toBeLessThan(first * 0.8)
  expect(second).toBeGreaterThan(0.5)
  expect(others).toEqual([first, first])
  expect(ships.map((ship) => ship.opacity)).toEqual([first, second, ...others])
})

it.each([
  [1, 720],
  [10, 720],
  [10, 1440],
  // A phone that is held upright.
  [10, 211],
])(
  'stays between the top and the corner with %i opponents on %i pixels',
  (opponents, height) => {
    const { notes, draw, endRound, wait } = start({ opponents, height })
    notes.news = '14 new generations, AI average 700 to 1250'
    const check = ({ words }: { words: Drawn[] }) => {
      const byPlace = words.toSorted((a, b) => b.bottom - a.bottom)
      // The player's score begins here as well.
      const [first, last] = [byPlace[0], byPlace.at(-1)]
      if (first === undefined || last === undefined) throw new Error('Nothing')
      expect(fromTop(first.bottom + first.size)).toBeCloseTo(6.3, 1)
      // The progress of the pilots begins at 90, and a g hangs below its line.
      expect(fromTop(last.bottom - last.size / 3)).toBeLessThan(88)
      for (const [i, { bottom, size }] of byPlace.entries()) {
        const above = byPlace[i - 1]
        if (above !== undefined) {
          expect(bottom + size).toBeLessThan(above.bottom - size * 0.2)
        }
        const pixels = (size / 2 / HALF_SCREEN) * height
        expect(pixels).toBeGreaterThan(5.9)
      }
      return byPlace.length
    }
    expect(check(draw())).toBe(opponents)
    endRound()
    expect(check(wait(CRASH_MS + 1000))).toBe(opponents + 3)
  }
)

it('opens after the crash into the result of all, without a jump, and folds up again', () => {
  const { notes, draw, endRound, score, state, wait } = start()
  notes.news = '3 new generations'
  score(300, 100, 2000, 300, 0)
  const before = draw()
  endRound()
  const quiet = wait(CRASH_MS - FRAME)
  expect(quiet).toEqual(before)

  /** The most that a line of an opponent moves from one picture to the next. */
  let furthest = 0
  let last = quiet
  const go = () => {
    const next = draw()
    for (const look of whats(quiet.ships)) {
      const bottomIn = ({ ships }: typeof next) =>
        ships.find(({ what }) => what === look)?.bottom ?? Number.NaN
      furthest = Math.max(furthest, Math.abs(bottomIn(next) - bottomIn(last)))
    }
    last = next
    return next
  }
  const opening = go()
  expect(whats(opening.words)).toContain('Round 1 of 3')
  // The title, the news and the player's own line come out of nothing.
  const isNew = ({ opacity }: Drawn) => opacity < 0.2
  expect(opening.words.filter(isNew)).toHaveLength(3)
  expect(opening.ships.filter(isNew).map(({ what }) => what)).toEqual([
    'player',
  ])

  for (let i = 0; i < 60; i++) go()
  const byPlace = last.words.toSorted((a, b) => b.bottom - a.bottom)
  expect(whats(byPlace)).toEqual([
    'Round 1 of 3',
    '2000',
    '300',
    '300',
    '100',
    '0',
    '3 new generations',
  ])
  // On equal points the player is first.
  const ships = last.ships.toSorted((a, b) => b.bottom - a.bottom)
  expect(whats(ships).indexOf('player')).toBe(1)
  expect(ships[1]?.bold).toBeGreaterThan(ships[0]?.bold ?? 1)
  expect(last.words[0]?.size).toBeGreaterThan((quiet.words[0]?.size ?? 0) * 1.4)

  wait(BOARD_MS - 62 * FRAME)
  state.nextRoundAt = state.now + 3000
  const folding = go()
  expect(whats(folding.words)).toEqual(['100', '2000', '300', '0'])
  for (let i = 0; i < 60; i++) go()
  const places = (drawn: Drawn[]) => drawn.map(({ bottom }) => bottom)
  expect(places(last.words)).toEqual(places(before.words))
  expect(furthest).toBeGreaterThan(0)
  expect(furthest).toBeLessThan(HALF_SCREEN * 0.06)
})

it('says where the envoys are from while it is open, and only then', () => {
  const { score, draw, endRound, state, wait } = start()
  sendEnvoys(state)
  score(2000, 300, 100, 300, 0)
  const before = draw()
  expect(before.labels).toEqual([])
  endRound()
  wait(CRASH_MS)
  const [opening] = wait(3 * FRAME).labels
  expect(opening?.opacity).toBeLessThan(0.3)

  const { labels, ships, words } = wait(1000)
  expect(whats(labels)).toEqual(['Pale', 'Rust', 'Haze', 'Cinder', 'You'])
  // Each stands on the line of its ship, between that and the points.
  for (const [i, { bottom, opacity, size, x }] of labels.entries()) {
    const ship = ships[i]
    expect(bottom + size / 2).toBeCloseTo(
      (ship?.bottom ?? 0) + (ship?.size ?? 0) / 2
    )
    expect(x).toBeGreaterThan(ship?.x ?? 0)
    expect(x).toBeLessThan(words[0]?.x ?? 0)
    expect(opacity).toBe(1)
  }
  wait(BOARD_MS)
  state.nextRoundAt = state.now + 3000
  const after = wait(1000)
  expect(after.labels).toEqual([])
  expect(after.ships.map(({ x }) => x)).toEqual(before.ships.map(({ x }) => x))
})

it('has room for the largest board that there can be', () => {
  const { board, notes, draw, endRound, score, state, wait } = start({
    opponents: 10,
  })
  sendEnvoys(state)
  score(...Array.from({ length: 11 }, () => 888_888))
  endRound()
  wait(CRASH_MS + 1000)
  notes.news = '8888 new generations, AI average 88,888 to 88,888'
  expect(draw().words).toHaveLength(13)
  const { words } = createLists()
  const turned = Quaternion.Identity()
  const pen = createPen(words, { turned, middle: Vector3.Zero() }, 720)
  board.fill(pen, state, { ...notes, height: 720, milliseconds: FRAME })
  expect(words.count).toBeGreaterThan(1000)
  expect(words.count).toBeLessThan(words.matrices.length / 16 / 1.5)
})

it('does not glide for people who want less motion', () => {
  const { draw, endRound, score, wait } = start({ glides: false })
  score(0, 100, 2000)
  endRound()
  wait(CRASH_MS - FRAME)
  const open = draw()
  expect(wait(2000)).toEqual(open)
  expect(open.words.at(-1)).toMatchObject({ what: 'Round 1 of 3', opacity: 1 })
})

it('makes room for the menu in a pause at once, and then opens again', () => {
  const { notes, draw, endRound, wait } = start()
  const before = draw()
  endRound()
  const open = wait(CRASH_MS + 1000)
  notes.isCovered = true
  expect(draw(0)).toEqual(before)
  notes.isCovered = false
  expect(whats(draw().words)).toContain('Round 1 of 3')
  expect(wait(1000)).toEqual(open)
})

it('folds up in front of the result of the game as in front of the next round', () => {
  const foldUp = (go: (game: ReturnType<typeof start>) => void) => {
    const game = start()
    game.score(300, 100, 2000, 300, 0)
    game.endRound()
    game.wait(BOARD_MS)
    go(game)
    return Array.from({ length: 50 }, () => game.draw())
  }
  const beforeRound = foldUp(({ state }) => {
    state.nextRoundAt = state.now + 3000
  })
  const beforeResult = foldUp(({ notes }) => {
    notes.isAway = true
  })
  expect(beforeResult).toEqual(beforeRound)
  const heights = beforeResult.map(({ words }) => words[1]?.bottom ?? 0)
  expect(new Set(heights).size).toBeGreaterThan(20)
})

describe('for a player who is alone', () => {
  /** A game without opponents, and rounds of it that are over. */
  const startAlone = (...rounds: number[]) => {
    const game = start({ opponents: 0 })
    game.state.rounds = rounds.map((score) => [
      { playerId: DEFAULT_PLAYER_ID, score, made: score },
    ])
    return game
  }

  it('is empty in the first round, and has the earlier rounds after that', () => {
    const { words, ships, labels } = startAlone().draw()
    expect([...words, ...ships, ...labels]).toEqual([])

    const second = startAlone(9350, 700).draw()
    expect(whats(second.labels)).toEqual(['Round 1', 'Round 2'])
    expect(whats(second.words)).toEqual(['9350', '700'])
    expect(second.ships).toEqual([])
    // A line has both, and the words begin below each other.
    const heights = (drawn: Drawn[]) => drawn.map(({ bottom }) => bottom)
    expect(heights(second.labels)).toEqual(heights(second.words))
    expect(new Set(second.labels.map(({ x }) => x)).size).toBe(1)
    expect(second.words.every(({ bold }) => bold === 1)).toBe(true)
  })

  it('opens with the new round at the end, in thicker lines', () => {
    const { notes, score, endRound, draw, wait } = startAlone(9350)
    const before = draw()
    notes.news = 'Total 10050, best 45200'
    score(700)
    endRound()
    expect(wait(CRASH_MS - FRAME)).toEqual(before)
    const opening = draw()
    expect(opening.labels.map(({ opacity }) => opacity < 0.2)).toEqual([
      false,
      true,
    ])
    const { labels, words } = wait(1000)
    expect(whats(labels)).toEqual(['Round 1', 'Round 2'])
    const byPlace = words.toSorted((a, b) => b.bottom - a.bottom)
    expect(whats(byPlace)).toEqual([
      'Round 2 of 3',
      '9350',
      '700',
      'Total 10050, best 45200',
    ])
    const [first, second] = labels
    expect(second?.bold).toBeGreaterThan(first?.bold ?? 1)
  })

  it('stays as it is after the last round, because the result comes', () => {
    const { score, endRound, draw, wait } = startAlone(9350, 700)
    const before = draw()
    score(50)
    endRound()
    expect(wait(CRASH_MS + 2000)).toEqual(before)
  })
})

it('is folded up at the start of the next game', () => {
  const { board, draw, endRound, state, wait } = start()
  const before = draw()
  endRound()
  wait(CRASH_MS + 1000)
  board.clear()
  state.endedAt = null
  expect(draw().words.map(({ bottom }) => bottom)).toEqual(
    before.words.map(({ bottom }) => bottom)
  )
})

describe('in a campaign', () => {
  const startCampaign = () => {
    const game = start({ opponents: 3 })
    game.notes.isCampaign = true
    return game
  }

  it('has the points of all pilots together below the list, in thicker lines', () => {
    const { score, draw } = startCampaign()
    score(9000, 50, 1200, 3000)
    const { words } = draw()
    expect(whats(words)).toEqual(['50', '1200', '3000', '4250', 'Home'])
    const [last, sum, name] = words.slice(-3)
    expect(name?.bottom).toBe(sum?.bottom)
    expect(sum?.x).toBe(last?.x)
    expect(sum?.bottom).toBeLessThan(last?.bottom ?? 0)
    expect(sum?.bold).toBeGreaterThan(1)
  })

  it('counts only this round there, while the pilots keep their points', () => {
    const { score, state, draw } = startCampaign()
    score(0, 50, 1200, 3000)
    for (const player of state.players.values()) player.roundPoints = 0
    const pilot = state.players.get('opponent-1')
    if (pilot !== undefined) pilot.roundPoints = 20
    expect(whats(draw().words)).toEqual(['50', '1200', '3000', '20', 'Home'])
  })

  it('then has the player next to the world, for each round, and whoever has more stands out', () => {
    const { score, endRound, state, wait, notes } = startCampaign()
    notes.news = 'You won 1 of 3. Again!'
    score(9000, 50, 1200, 3000)
    endRound()
    // The one before it.
    state.rounds.unshift([
      { playerId: DEFAULT_PLAYER_ID, score: 700, made: 700 },
      // It lost its fourth ship in this round, and with it 100 points.
      { playerId: 'opponent-1', score: 300, made: 400 },
      { playerId: 'opponent-2', score: 300, made: 300 },
    ])
    const { words, labels, ships } = wait(CRASH_MS + 2000)
    const shown = words.filter(({ opacity }) => opacity > 0)
    const numbers = ['You', 'Home', '700', '700', '9000', '4250']
    expect(whats(shown)).toEqual([
      'Round 2 of 3',
      ...numbers,
      'You won 1 of 3. Again!',
    ])
    expect(whats(labels)).toEqual(['Round 1', 'Round 2'])
    expect(ships.filter(({ opacity }) => opacity > 0)).toEqual([])
    // With as many points as all of them the player has not won.
    const bold = shown.filter((each) => (each.bold ?? 1) > 1)
    expect(bold.map(({ what, x }) => [what, x === shown[2]?.x])).toEqual([
      ['700', true],
      ['9000', false],
    ])
    // Everything has its own line, and the news is the last.
    const bottoms = shown.map(({ bottom }) => bottom)
    expect(bottoms.toSorted((a, b) => b - a)).toEqual(bottoms)
  })
})
