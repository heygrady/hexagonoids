// The first sketch: pairs that meet at random or by standing, against one panel that all meet.
// It uses only who won. Not product code.
import { after, free, playAgents, status, toMove } from './lib.mjs'

/** A start position after `plies` random moves. Both players will play both sides of it. */
const opening = (plies, rng) => {
  for (;;) {
    let key = 0
    for (let i = 0; i < plies && status[key] === 0; i++) {
      const moves = free[key]
      key = after(key, moves[Math.floor(rng.gen() * moves.length)], toMove[key])
    }
    if (status[key] === 0) return key
  }
}
const shuffled = (n, rng) => {
  const a = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng.gen() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const points = (r) => (r === 1 ? 1 : r === 0 ? 0.5 : 0)

/**
 * o.panel: how many agents of this generation everybody meets
 * o.hall: how many earlier champions everybody meets
 * o.openings: how many start positions; o.plies: 0 to this many random moves before the game
 * o.share: divide the credit for each test by how many earn it (competitive fitness sharing)
 * o.pairing: 'panel' (all meet the same opponents) or 'swiss' or 'random' (rounds of pairs)
 */
export const pairs = (options) => {
  const o = {
    panel: 10,
    hall: 10,
    openings: 4,
    plies: 3,
    share: true,
    pairing: 'panel',
    rounds: 10,
    ...options.tournament,
  }
  const hall = [] // the champion of every generation so far
  const state = { hall, games: 0 }
  const score = async (entries, rng) => {
    const N = entries.length
    const draw = rng.derive('draw')
    const agents = entries.map((e) => e.agent)
    const starts = Array.from({ length: o.openings }, () =>
      opening(Math.floor(draw.gen() * (o.plies + 1)), draw)
    )
    const oldies = shuffled(hall.length, draw)
      .slice(0, o.hall)
      .map((i) => hall[i])
    const total = new Float64Array(N)
    let games = 0
    // Everybody takes the same tests: an opponent, a start and a side
    const common = (opponent) => {
      for (const start of starts)
        for (const side of [1, -1]) {
          const got = agents.map((a) => {
            const r =
              side === 1
                ? playAgents(a, opponent, draw, start)
                : -playAgents(opponent, a, draw, start)
            return points(r)
          })
          games += N
          let sum = 0
          for (const g of got) sum += g
          // A test that few pass is worth more; one that all or none pass says nothing.
          const worth = o.share ? (sum === 0 ? 0 : 1 / sum) : 1 / N
          got.forEach((g, i) => (total[i] += g * worth))
        }
    }
    if (o.pairing === 'panel')
      for (const i of shuffled(N, draw).slice(0, o.panel)) common(agents[i])
    else {
      const standing = new Float64Array(N)
      const met = agents.map(() => new Set())
      const conceded = new Float64Array(N)
      const results = []
      for (let r = 0; r < o.rounds; r++) {
        const luck = shuffled(N, draw)
        const order = luck.slice()
        if (o.pairing === 'swiss')
          order.sort((a, b) => standing[b] - standing[a])
        const left = new Set(order)
        for (const i of order) {
          if (!left.delete(i)) continue
          let j = -1
          for (const k of left)
            if (!met[i].has(k)) {
              j = k
              break
            }
          if (j < 0) j = left.values().next().value
          if (j === undefined) break
          left.delete(j)
          met[i].add(j)
          met[j].add(i)
          for (const start of starts) {
            const a = points(playAgents(agents[i], agents[j], draw, start))
            const b = 1 - points(playAgents(agents[j], agents[i], draw, start))
            games += 4
            standing[i] += a + b
            standing[j] += 2 - a - b
            conceded[j] += a + b
            conceded[i] += 2 - a - b
            results.push([i, j, a + b], [j, i, 2 - a - b])
          }
        }
      }
      const per = 2 * o.rounds * o.openings
      for (const [i, j, p] of results)
        total[i] += o.share ? p / (per * (conceded[j] / per + 0.05)) / N : p / N
    }
    for (const old of oldies) common(old)
    state.games += games / N
    let best = 0
    for (let i = 1; i < N; i++) if (total[i] > total[best]) best = i
    hall.push(agents[best])
    // Between 0 and 1, best near 1, as the page's score is
    const top = Math.max(...total)
    return Array.from(total, (t) => (top === 0 ? 0 : t / top))
  }
  score.state = state
  return score
}

/** Which of these agents is the strongest, when all meet all from the same starts? */
export const rematchAfterPairs = (agents, rng, starts = 24, plies = 3) => {
  const from = [
    0,
    ...Array.from({ length: starts - 1 }, () =>
      opening(Math.floor(rng.gen() * (plies + 1)), rng)
    ),
  ]
  const total = new Float64Array(agents.length)
  for (let i = 0; i < agents.length; i++)
    for (let j = 0; j < i; j++)
      for (const s of from) {
        const a =
          points(playAgents(agents[i], agents[j], rng, s)) +
          1 -
          points(playAgents(agents[j], agents[i], rng, s))
        total[i] += a
        total[j] += 2 - a
      }
  let best = 0
  for (let i = 1; i < total.length; i++) if (total[i] >= total[best]) best = i
  return best
}
