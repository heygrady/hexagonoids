import * as environment from '@heygrady/tictactoe-environment'
import * as game from '@heygrady/tictactoe-game'
// Shared by all study scripts: the game as tables, agents as tables of moves, the exam, the page's
// score, and one training run in one thread that repeats exactly from its seed.
import { Activation, defaultNEATConfigOptions } from '@neat-evolution/core'
import {
  defaultPopulationOptions,
  createReproducer,
} from '@neat-evolution/evolution'
import { createExecutor } from '@neat-evolution/executor'
import * as hyper from '@neat-evolution/hyperneat'
import * as neat from '@neat-evolution/neat'
import { createRNG } from '@neat-evolution/utils'

const { keyToBoard, checkState, getValidMoves, boardToInput } = game

// ---- the game as tables, over base-3 keys. Player 1 always starts.
const SIZE = 19683
const POW = Array.from({ length: 9 }, (_, i) => 3 ** (8 - i))
export const WIN1 = 1
export const WIN2 = 2
export const DRAW = 3
export const status = new Int8Array(SIZE).fill(-1) // 0 running, WIN1, WIN2, DRAW
export const toMove = new Int8Array(SIZE) // 1 or -1
export const free = new Array(SIZE)
export const optimal = new Array(SIZE) // moves that keep the best result
export const valueOf = new Int8Array(SIZE) // for the player to move
export const after = (key, move, player) =>
  key + (player === 1 ? 1 : 2) * POW[move]
const running = []
const visit = (key, player) => {
  if (status[key] !== -1) return valueOf[key]
  const board = keyToBoard(key)
  const [won, drawn, winner] = checkState(board)
  toMove[key] = player
  if (won) {
    status[key] = winner === 1 ? WIN1 : WIN2
    return (valueOf[key] = -1)
  }
  if (drawn) {
    status[key] = DRAW
    return (valueOf[key] = 0)
  }
  status[key] = 0
  free[key] = getValidMoves(board)
  const values = free[key].map((m) => -visit(after(key, m, player), -player))
  valueOf[key] = Math.max(...values)
  optimal[key] = free[key].filter((_, i) => values[i] === valueOf[key])
  running.push(key)
  return valueOf[key]
}
visit(0, 1)
export const positions = running // every position where somebody has to move

// The network's input for a position, and the square that each output stands for.
export const inputs = new Array(SIZE)
const squares = new Array(SIZE)
for (const key of running) {
  if (key === 0) {
    inputs[key] = [...Array(9).fill(0), ...Array(9).fill(1)]
    squares[key] = [0, 1, 2, 3, 4, 5, 6, 7, 8]
    continue
  }
  const [input, transform] = boardToInput(keyToBoard(key), toMove[key])
  inputs[key] = input
  const at = transform([0, 1, 2, 3, 4, 5, 6, 7, 8]) // at[square] = output
  squares[key] = Array(9)
  for (let s = 0; s < 9; s++) squares[key][at[s]] = s
}

// ---- an agent: for each position the squares it likes best, worked out once, when needed
export const agentOf = (executor, extraInput = false) => {
  const cache = new Array(SIZE)
  return (key) => {
    let moves = cache[key]
    if (moves !== undefined) return moves
    const input = inputs[key]
    const out = executor.forward(extraInput ? [...input, 1] : input)
    const square = squares[key]
    let best = -Infinity
    moves = []
    for (let i = 0; i < 9; i++) {
      const s = square[i]
      if (Math.floor(key / POW[s]) % 3 !== 0) continue
      const v = out[i]
      if (v > best) {
        best = v
        moves = [s]
      } else if (v === best) moves.push(s)
    }
    if (moves.length === 0) moves = free[key] // not a number: neatAI falls back to any free square
    cache[key] = moves
    return moves
  }
}

// ---- the exam, the same as takeExam in the package but on tables
const seenR = new Float64Array(SIZE)
const seenP = new Float64Array(SIZE)
const stamp = new Int32Array(SIZE)
const stampP = new Int32Array(SIZE)
let clock = 0
export const exam = (agent) => {
  let positionsSeen = 0
  let blunders = 0
  const side = (me) => {
    clock++
    const lost = me === 1 ? WIN2 : WIN1
    const random = (key, player) => {
      const st = status[key]
      if (st !== 0) return st === lost ? 1 : 0
      if (stamp[key] === clock) return seenR[key]
      let sum = 0
      let moves = free[key]
      if (player === me) {
        moves = agent(key)
        positionsSeen++
        for (const m of moves)
          if (-valueOf[after(key, m, player)] < valueOf[key]) {
            blunders++
            break
          }
      }
      for (const m of moves) sum += random(after(key, m, player), -player)
      stamp[key] = clock
      return (seenR[key] = sum / moves.length)
    }
    const perfect = (key, player) => {
      const st = status[key]
      if (st !== 0) return st === lost ? 1 : 0
      if (stampP[key] === clock) return seenP[key]
      let sum = 0
      const moves = player === me ? agent(key) : optimal[key]
      for (const m of moves) sum += perfect(after(key, m, player), -player)
      stampP[key] = clock
      return (seenP[key] = sum / moves.length)
    }
    return [random(0, 1), perfect(0, 1)]
  }
  const [r1, p1] = side(1)
  const [r2, p2] = side(-1)
  return {
    random: (r1 + r2) / 2,
    perfect: (p1 + p2) / 2,
    blunders,
    positions: positionsSeen,
  }
}

// ---- the page's opponents as tables: the exact chance of each move, drawn with one number
const { toPolicy } = environment
const tableOf = (playerFn) => {
  const policy = toPolicy(playerFn)
  const cache = new Array(SIZE)
  return (key) => {
    let row = cache[key]
    if (row === undefined) {
      const chances = policy(keyToBoard(key), toMove[key])
      let sum = 0
      row = [chances.map(([m]) => m), chances.map(([, c]) => (sum += c))]
      cache[key] = row
    }
    return row
  }
}
export const opponents = {
  minimaxAI: tableOf(game.minimaxAI),
  sleeperAI: tableOf(game.sleeperAI),
  randomAI: tableOf(game.randomAI),
  heuristicAI: tableOf(game.heuristicAI),
  simpleAI: tableOf(game.simpleAI),
}
const drawFrom = ([moves, sums], u) => {
  for (let i = 0; i < moves.length - 1; i++) if (u < sums[i]) return moves[i]
  return moves[moves.length - 1]
}
const pick = (moves, rng) =>
  moves.length === 1 ? moves[0] : moves[Math.floor(rng.gen() * moves.length)]

/** One game of an agent against a table opponent: 1 win, 0 draw, -1 loss for the agent. */
export const playOpponent = (agent, opponent, me, rng) => {
  let key = 0
  let player = 1
  while (status[key] === 0) {
    const m =
      player === me ? pick(agent(key), rng) : drawFrom(opponent(key), rng.gen())
    key = after(key, m, player)
    player = -player
  }
  if (status[key] === DRAW) return 0
  return (status[key] === WIN1) === (me === 1) ? 1 : -1
}
/** One game between two agents: 1 if the first player wins, 0 draw, -1. */
export const playAgents = (a, b, rng, start = 0) => {
  let key = start
  while (status[key] === 0) {
    const player = toMove[key]
    key = after(key, pick((player === 1 ? a : b)(key), rng), player)
  }
  return status[key] === DRAW ? 0 : status[key] === WIN1 ? 1 : -1
}

// The page's numbers: win 1, draw 0.5, loss -0.1; first player 0.4, second 0.6
const RAW = { 1: 1, 0: 0.5, '-1': -0.1 }
const norm = (raw, max) => (raw + 0.1) / (max + 0.1)
export const gauntlet = (agent, rng, repeat = 1) => {
  let total = 0
  for (const [name, matches, weight, max] of [
    ['minimaxAI', 5, 0.6, 0.5],
    ['sleeperAI', 30, 0.4, 1],
  ]) {
    let sum = 0
    const n = matches * repeat
    for (let i = 0; i < n; i++) {
      sum += 0.4 * norm(RAW[playOpponent(agent, opponents[name], 1, rng)], max)
      sum += 0.6 * norm(RAW[playOpponent(agent, opponents[name], -1, rng)], max)
    }
    total += (weight * sum) / n
  }
  return total
}
export const matchScores = (a, b, rng) => {
  const g1 = playAgents(a, b, rng)
  const g2 = playAgents(b, a, rng)
  return [
    0.4 * norm(RAW[g1], 1) + 0.6 * norm(RAW[-g2], 1),
    0.4 * norm(RAW[g2], 1) + 0.6 * norm(RAW[-g1], 1),
  ]
}

// ---- one training run
const allActivations = [
  'Linear',
  'Step',
  'ReLU',
  'LeakyReLU',
  'ELU',
  'Sigmoid',
  'Swish',
  'HardSigmoid',
  'Tanh',
  'HardTanh',
  'Gaussian',
  'OffsetGaussian',
  'GELU',
  'Square',
  'Abs',
  'Softsign',
  'Exp',
  'ClippedExp',
  'Softplus',
  'Mish',
].map((n) => Activation[n])

/** Links every input to every output, with weights between -size and size. */
const linkAll = async (population, size, rng) => {
  for (const o of population.organismValues()) {
    const g = o.genome
    for (const from of g.inputs.keys())
      for (const to of g.outputs.keys()) {
        const innovation = await g.state.neat().getConnectInnovation(from, to)
        const weight = (rng.gen() - 0.5) * 2 * size
        g.insertLink(
          g.createLink(
            { from, to, weight, innovation },
            g.config.link(),
            g.state.link()
          ),
          true
        )
      }
  }
}

/**
 * options: algorithm, population, neat, genome, biasInput, start: 'sparse' | 'full', startWeight,
 * initialMutations, pop (population options), agents (how many to score in all)
 * score(agents, context) returns the fitness of each agent of a generation
 */
export const createRun = async (options, seed) => {
  const algorithm = options.algorithm ?? 'NEAT'
  const rng = createRNG(seed)
  const size = options.population ?? 100
  const isHyper = algorithm === 'HyperNEAT'
  const module = isHyper ? hyper : neat
  const description = { inputs: options.biasInput ? 19 : 18, outputs: 9 }
  const evaluator = { environment: { description } }
  const genomeOptions = isHyper
    ? {
        ...hyper.defaultHyperNEATGenomeOptions,
        hiddenActivations: allActivations,
        outputActivations: [Activation.Softmax],
        hiddenActivation: Activation.GELU,
        outputActivation: Activation.Softmax,
        ...options.genome,
      }
    : {
        ...neat.defaultNEATGenomeOptions,
        hiddenActivation: Activation.GELU,
        outputActivation: Activation.Softmax,
        ...options.genome,
      }
  const population = module.createPopulation(
    createReproducer,
    evaluator,
    { ...defaultNEATConfigOptions, mutateOnlyOneLink: false, ...options.neat },
    { ...defaultPopulationOptions, ...options.pop, populationSize: size },
    genomeOptions
  )
  const algorithmObject = isHyper
    ? hyper.HyperNEATAlgorithm
    : neat.NEATAlgorithm
  if (options.start === 'full')
    await linkAll(population, options.startWeight ?? 1, rng.derive('links'))
  const mutations =
    options.initialMutations ?? (options.start === 'full' ? 0 : 100)
  for (let i = 0; i < mutations; i++)
    await population.mutate(rng.derive(`mutation:${i}`))
  const toAgent = (organism) =>
    agentOf(
      createExecutor(algorithmObject.createPhenotype(organism.genome)),
      options.biasInput
    )
  return { population, rng, toAgent, size }
}

const rank = (xs) => {
  const order = xs.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0])
  const r = Array(xs.length)
  for (let i = 0; i < order.length;) {
    let j = i
    while (j < order.length && order[j][0] === order[i][0]) j++
    for (let k = i; k < j; k++) r[order[k][1]] = (i + j - 1) / 2
    i = j
  }
  return r
}
export const correlation = (a, b) => {
  const x = rank(a)
  const y = rank(b)
  const m = (x.length - 1) / 2
  let xy = 0
  let xx = 0
  let yy = 0
  for (let i = 0; i < x.length; i++) {
    xy += (x[i] - m) * (y[i] - m)
    xx += (x[i] - m) ** 2
    yy += (y[i] - m) ** 2
  }
  return xx === 0 || yy === 0 ? 0 : xy / Math.sqrt(xx * yy)
}
