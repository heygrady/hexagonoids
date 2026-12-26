// node product.mjs <out.jsonl> <algorithm> <first seed> <runs> [rounds]: trains with the finished code
// of `tictactoe-demo`, in rounds of 10 generations as the page does, and examines the champion after
// each round. Build the package first.
import { appendFileSync } from 'node:fs'
import { Worker } from 'node:worker_threads'
import { Training } from '@heygrady/tictactoe-demo'
import { takeExam } from '@heygrady/tictactoe-environment'
import { neatAI } from '@heygrady/tictactoe-game'
import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'

const worker = new URL(
  './train.worker.js',
  import.meta.resolve('@heygrady/tictactoe-demo')
)
const [out, algorithm, from, runs, rounds = '10'] = process.argv.slice(2)
const exam = (champion) => {
  const executor = championExecutor(algorithms[algorithm], champion)
  const { lossToRandom, lossToPerfect, scoreAgainstRandom } = takeExam(
    (b, p, o) => neatAI(b, p, { ...o, executor })
  )
  return [lossToRandom, lossToPerfect, scoreAgainstRandom]
}
for (let seed = +from; seed < +from + +runs; seed++) {
  const training = new Training({
    algorithm,
    seed: `product ${seed}`,
    populations: 4,
    createWorker: () => new Worker(worker),
  })
  const started = performance.now()
  const curve = []
  let alone
  for (let round = 0; round < +rounds; round++) {
    await training.evolve(10)
    alone = training.saved.populations.map((p) => exam(p.champion))
    curve.push([
      training.generation,
      ...exam(training.champion),
      training.champion.generation,
    ])
  }
  const seconds = (performance.now() - started) / 1000
  appendFileSync(
    out,
    JSON.stringify({
      algorithm,
      seed,
      seconds,
      bytes: JSON.stringify(training.saved).length,
      champion: curve.at(-1).slice(1, 4),
      alone,
      curve,
    }) + '\n'
  )
}
console.log('done')
