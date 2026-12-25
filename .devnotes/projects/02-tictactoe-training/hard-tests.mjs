// The third sketch: shared tests, and a memory of the hardest ones. A test can be replayed exactly:
// an opponent, a start, a side and the luck of every move. Those that good agents of earlier
// generations lost come back, until they are easy. Not product code.
import { makeTest, play } from './shared-tests.mjs'

const shuffled = (n, rng) => {
  const a = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng.gen() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
/**
 * o.games: games for each agent in a generation
 * o.agents: the share of new tests against other agents, half of this generation and half champions
 * o.memory: the share of games that are remembered tests, once there are enough
 * o.slips: the chance that an agent, as opponent, makes a random move
 * o.points: win, draw, loss
 * o.plies: new tests start after up to this many random moves
 * o.keepAll: also remember the tests that everybody lost
 */
export const hardTests = (options) => {
  const o = {
    games: 1600,
    agents: 0,
    memory: 0.5,
    slips: 0.25,
    points: [1, 0.8, 0],
    share: false,
    plies: 0,
    keepAll: false,
    hallOnly: false,
    regret: false,
    ...options.tournament,
  }
  const hall = []
  const state = { hall, games: 0 }
  let memory = [] // { test, side, lost }: lost is the share of good agents that lost it last time
  const cap = Math.round(o.games * o.memory)
  const score = async (entries, rng) => {
    const N = entries.length
    const agents = entries.map((e) => e.agent)
    const draw = rng.derive('draw')
    const items = memory.map(({ test, side }) => ({ test, side, old: true }))
    while (items.length < o.games) {
      let opponent = null
      if (draw.gen() < o.agents) {
        const pool =
          hall.length > 0 && (o.hallOnly || draw.gen() < 0.5) ? hall : agents
        opponent = pool[Math.floor(draw.gen() * pool.length)]
      }
      const test = makeTest(opponent, draw, {
        plies: o.plies,
        slips: opponent === null ? 1 : o.slips,
      })
      items.push({ test, side: 1 }, { test, side: -1 })
    }
    const total = new Float64Array(N)
    const results = items.map(({ test, side }) => {
      const got = agents.map((a) =>
        play(a, test.opponent, side, test.start, test.luck, o.points)
      )
      let sum = 0
      for (const g of got) sum += g
      for (let i = 0; i < N; i++)
        total[i] += o.share ? (sum > 0 ? got[i] / sum : 0) : got[i]
      return got
    })
    state.games += items.length
    const order = shuffled(N, draw).sort((a, b) => total[b] - total[a])
    hall.push(agents[order[0]])
    // What the best quarter still loses is worth keeping. What everybody loses may be impossible.
    const good = order.slice(0, Math.ceil(N / 4))
    memory = items
      .map((item, t) => {
        // regret: how far the good ones stay behind the best result that anybody had
        if (o.regret) {
          const top = Math.max(...results[t])
          return {
            ...item,
            lost:
              good.reduce((s, i) => s + top - results[t][i], 0) / good.length,
            all: false,
          }
        }
        return {
          ...item,
          lost:
            good.filter((i) => results[t][i] === o.points[2]).length /
            good.length,
          all: results[t].every((g) => g === o.points[2]),
        }
      })
      .filter((m) => m.lost > 0 && (o.keepAll || !m.all))
      .sort((a, b) => b.lost - a.lost)
      .slice(0, cap)
    state.memory = memory.length
    globalThis.watch?.({
      items,
      results,
      order,
      agents,
      total,
      o,
      remembered: items.filter((i) => i.old).length,
    })
    const top = total[order[0]]
    return Array.from(total, (t) => (top === 0 ? 0 : t / top))
  }
  score.state = state
  return score
}
