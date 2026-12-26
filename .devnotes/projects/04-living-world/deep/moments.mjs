// Moments two seconds before a pilot of the runs `game-*` hit a rock, and what others make of them.
import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

import { championsOf } from './champions.mjs'
import { useBuild } from './variants.mjs'

useBuild('points')
export const { engine, env, mean, rule } =
  await import('../../03-hexagonoids-training/pilots.mjs')

const STEP = 33
const BEFORE = 2000
const PERSON = 'player-1'
const TEACHERS = [
  'game-hunter-1@500',
  'game-miner-1@500',
  'game-generalist-1@500',
  'game-hunter-2@500',
  'game-generalist-2@500',
]
/** The newest ten champions of a run, up to a generation. */
export const networks = (word) => {
  const [run, generation = '1e9'] = word.split('@')
  return championsOf(run)
    .filter((x) => x.champion.generation <= Number(generation))
    .slice(-10)
    .map(({ champion }) => {
      const executor = championExecutor(algorithms.NEAT, champion)
      return (game) => env.createNetworkPilot(executor, game)
    })
}

/** Copies of a game, each with the ship that hits a rock two seconds later. */
export const collect = (seed, count) => {
  const game = engine.createGame({ seed, useFastThrust: true })
  const { state, rng } = game
  engine.startArena(state, PERSON, 9, rng)
  state.players.get(PERSON).lives = Number.MAX_SAFE_INTEGER
  const teachers = TEACHERS.map((word) => networks(word).at(-1))
  const pilots = [...state.players.keys()].map((id, i) => [
    id,
    (id === PERSON ? rule : teachers[i % teachers.length])(game),
  ])
  const moments = []
  const copies = []
  const hooks = {
    onCollision: (a, b, type) => {
      if (type !== 'ship-rock') return
      const { id } = a.type === 'ship' ? a : b
      const { playerId } = state.ships.get(id)
      const [copy] = copies
      const ship = copy?.state.ships.get(id)
      if (playerId === PERSON || ship === undefined) return
      if (engine.canBeHit(copy.state, ship)) moments.push({ copy, playerId })
    },
  }
  const inputs = {}
  while (moments.length < count) {
    for (const [id, pilot] of pilots) inputs[id] = pilot.fly(state, id)
    copies.push(engine.copyGame(state))
    if (state.now - copies[0].state.now > BEFORE) copies.shift()
    game.tick(inputs, STEP, hooks)
  }
  return moments
}

/** Whether this pilot hits a rock within three seconds. The others let go of their keys. */
export const hits = ({ copy, playerId }, create, i) => {
  const game = engine.createGame({ seed: `dodge-${i}` })
  const { state } = game
  engine.startFromCopy(state, copy)
  const { shipId } = state.players.get(playerId)
  const pilot = create(game)
  let hit = false
  const onCollision = (a, b, type) => {
    if (type === 'ship-rock' && (a.id === shipId || b.id === shipId)) hit = true
  }
  for (let t = 0; t < 3000 && !hit && state.ships.has(shipId); t += STEP)
    game.tick({ [playerId]: pilot.fly(state, playerId) }, STEP, { onCollision })
  return hit
}
