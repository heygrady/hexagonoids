// What does it pay to stand still? node still.mjs [games=200]: points of whole games in Play, and in the arena with four opponents.
import { engine, mean, rule, sd, still } from './pilots.mjs'
const n = +(process.argv[2] ?? 200),
  ID = 'player-1'
const play = (create, seed, opponents) => {
  const game = engine.createGame({ seed, useFastThrust: true }),
    { state, rng } = game
  if (opponents) engine.startArena(state, ID, opponents, rng)
  else engine.startPlayer(state, ID, rng)
  const pilot = create(game),
    fly = engine.createOpponentPilots(() => rule(game))
  for (let t = 0; state.endedAt == null && t < 18000; t++)
    game.tick({ ...fly(state), [ID]: pilot.fly(state, ID) }, 33)
  return state.players.get(ID).score
}
for (const [mode, opponents] of [
  ['Play', 0],
  ['Arena', 4],
])
  for (const [name, create] of Object.entries({
    'rule-based': rule,
    ...still,
  })) {
    const p = Array.from({ length: n }, (_, i) =>
      play(create, `still-${i}`, opponents)
    )
    console.log(
      `${mode.padEnd(6)} ${name.padEnd(38)} ${mean(p).toFixed(0).padStart(6)} ± ${((2 * sd(p)) / Math.sqrt(n)).toFixed(0)}`
    )
  }
