// The second sketch: one set of tests that everybody takes. A test is an opponent, a start, a side
// and the slips that the opponent makes. It uses only who won. Not product code.
import { after, free, status, toMove } from './lib.mjs'

const choose = (moves, u) =>
  moves.length === 1 ? moves[0] : moves[Math.floor(u * moves.length)]
/** One game. luck: per ply, whether the opponent slips and which square it then takes. */
export const play = (agent, opponent, side, start, luck, points) => {
  let key = start
  let ply = 0
  while (status[key] === 0) {
    const player = toMove[key]
    const [slip, u] = luck[ply++]
    const moves =
      player === side ? agent(key) : slip ? free[key] : opponent(key)
    key = after(key, choose(moves, u), player)
  }
  const st = status[key]
  return st === 3
    ? points[1]
    : (st === 1) === (side === 1)
      ? points[0]
      : points[2]
}
const shuffled = (n, rng) => {
  const a = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng.gen() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export const makeTest = (opponent, rng, o) => {
  let start = 0
  do {
    start = 0
    const plies = Math.floor(rng.gen() * (o.plies + 1))
    for (let i = 0; i < plies && status[start] === 0; i++)
      start = after(start, choose(free[start], rng.gen()), toMove[start])
  } while (status[start] !== 0)
  const luck = Array.from({ length: 9 }, () => [rng.gen() < o.slips, rng.gen()])
  return { opponent, start, luck }
}

/**
 * o.panel, o.hall: opponents from this generation, and from the champions of earlier ones
 * o.movers: opponents that take any free square
 * o.tests: games for each opponent and side; o.plies: up to this many random first moves
 * o.slips: the chance that an opponent makes a random move instead of its own
 * o.share: competitive fitness sharing; o.points: win, draw, loss
 */
export const sharedTests = (options) => {
  const o = {
    movers: 0,
    panel: 10,
    hall: 10,
    tests: 4,
    plies: 0,
    slips: 0.2,
    share: true,
    points: [1, 0.5, 0],
    ...options.tournament,
  }
  const hall = []
  const state = { hall, games: 0 }
  const score = async (entries, rng) => {
    const N = entries.length
    const agents = entries.map((e) => e.agent)
    const draw = rng.derive('draw')
    const opponents = [
      ...shuffled(N, draw)
        .slice(0, o.panel)
        .map((i) => agents[i]),
      ...shuffled(hall.length, draw)
        .slice(0, o.hall)
        .map((i) => hall[i]),
      ...Array(o.movers).fill(null),
    ]
    const shared = new Float64Array(N)
    const plain = new Float64Array(N)
    for (const opponent of opponents)
      for (let t = 0; t < o.tests; t++) {
        const test = makeTest(
          opponent,
          draw,
          opponent === null ? { ...o, slips: 1 } : o
        )
        for (const side of [1, -1]) {
          const got = agents.map((a) =>
            play(a, opponent, side, test.start, test.luck, o.points)
          )
          state.games++
          let sum = 0
          for (const g of got) sum += g
          for (let i = 0; i < N; i++) {
            plain[i] += got[i]
            if (sum > 0) shared[i] += got[i] / sum
          }
        }
      }
    const total = o.share ? shared : plain
    let best = 0
    for (let i = 1; i < N; i++) if (total[i] > total[best]) best = i
    hall.push(agents[best])
    const top = total[best]
    return Array.from(total, (t) => (top === 0 ? 0 : t / top))
  }
  score.state = state
  return score
}

/** The strongest of these agents, when all take the same tests against each other. */
export const rematch = (agents, rng, o = {}) => {
  const settings = {
    plies: 0,
    slips: 0.2,
    points: [1, 0.5, 0],
    tests: 10,
    ...o,
  }
  const total = new Float64Array(agents.length)
  for (const opponent of agents)
    for (let t = 0; t < settings.tests; t++) {
      const test = makeTest(opponent, rng, settings)
      for (const side of [1, -1])
        agents.forEach(
          (a, i) =>
            (total[i] += play(
              a,
              opponent,
              side,
              test.start,
              test.luck,
              settings.points
            ))
        )
    }
  let best = 0
  for (let i = 1; i < total.length; i++) if (total[i] >= total[best]) best = i
  return best
}
