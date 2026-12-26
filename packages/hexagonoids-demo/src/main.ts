import { argv, exitCode } from 'node:process'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

import { GOAL_NAMES, type GoalName } from '@heygrady/hexagonoids-environment'
import type { AlgorithmName } from '@neat-evolution/evolution-session/algorithms'

import {
  DEFAULT_TRAINING_METHOD,
  SUPPORTED_ALGORITHMS,
} from './algorithmSettings.js'
import { runCli as runReplayCli } from './cli.js'
import { formatExamResult, runExam } from './features/exam/runExam.js'
import { train } from './train.js'

const usage = () =>
  [
    'Usage:',
    '  hexagonoids-demo train [options]',
    '  hexagonoids-demo exam [<best-genome.json> ...] [options]',
    '  hexagonoids-demo replay [--path] <best-genome.json> [options]',
    '',
    'Commands:',
    '  train   Train agents, and save the best ones',
    '  exam    Say how well saved networks play, in whole games',
    '  replay  Play one game with a saved network',
    '',
    'Options for train:',
    `  --method <name>         ${SUPPORTED_ALGORITHMS.join(' | ')} (default: ${DEFAULT_TRAINING_METHOD})`,
    `  --goal <name>           ${GOAL_NAMES.join(' | ')} (default: miner)`,
    '  --generations <int>     How many generations to train (default: 200)',
    '  --seconds <int>         Stop after this time (default: 900)',
    '  --populationSize <int>  Networks in a generation (default: 100)',
    '  --games <int>           Flights for each network (default: 8)',
    '  --maxTicks <int>        Longest flight, in steps of 33 ms (default: 3600, alone 18000)',
    '  --alone                 Each network flies alone in Play, and not with the others in the arena',
    '  --seed <seed>           The same seed gives the same networks again',
    '  --threads <int>         Workers (default: one less than the cores)',
    '  --outputDir <path>      Where the files go (default: this package)',
    '  --logInterval <int>     Report every so many generations (default: 10)',
    '',
    'Options for exam:',
    '  --games <int>           Whole games for each pilot (default: 100)',
    '  --others <int>          Fly in the arena against so many rule-based pilots',
    '  --seed <seed>           Another name gives other games',
    '',
    'Options for replay:',
    '  --seed <seed>',
    '  --maxTicks <int>',
    '  --dtMs <int>',
    '  --thrustMath <fast|quaternion>',
  ].join('\n')

const text = { type: 'string' } as const

/** Reads a number above zero, or nothing when the option was not given. */
const readInt = (name: string, value: string | undefined) => {
  if (value == null) return undefined
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`Invalid value for --${name}.`)
  }
  return parsed
}

const isSupportedAlgorithm = (value: string): value is AlgorithmName =>
  SUPPORTED_ALGORITHMS.some((name) => name === value)

const isGoal = (value: string): value is GoalName =>
  GOAL_NAMES.some((name) => name === value)

const runTrainCommand = async (args: string[]): Promise<void> => {
  const { values } = parseArgs({
    args,
    options: {
      method: text,
      generations: text,
      seconds: text,
      populationSize: text,
      games: text,
      goal: text,
      maxTicks: text,
      seed: text,
      threads: text,
      outputDir: text,
      logInterval: text,
      alone: { type: 'boolean' },
    },
  })
  const { goal, method, seed, outputDir } = values
  if (method != null && !isSupportedAlgorithm(method)) {
    throw new Error(`Unknown method "${method}".\n\n${usage()}`)
  }
  if (goal != null && !isGoal(goal)) {
    throw new Error(`Unknown goal "${goal}".\n\n${usage()}`)
  }
  const threads = readInt('threads', values.threads)
  const result = await train({
    method,
    generations: readInt('generations', values.generations),
    seconds: readInt('seconds', values.seconds),
    populationSize: readInt('populationSize', values.populationSize),
    games: readInt('games', values.games),
    goal,
    maxTicks: readInt('maxTicks', values.maxTicks),
    alone: values.alone,
    logInterval: readInt('logInterval', values.logInterval),
    outputDir,
    ...(seed != null && { seed }),
    ...(threads != null && { threads }),
  })
  console.log(`Best network: ${result.bestFilePath}`)
  console.log(`Every generation: ${result.generationsLogPath}`)
}

const runExamCommand = (args: string[]): void => {
  const { values, positionals } = parseArgs({
    args,
    options: { games: text, others: text, seed: text },
    allowPositionals: true,
  })
  const games = readInt('games', values.games)
  const others = readInt('others', values.others)
  runExam({
    paths: positionals,
    ...(games != null && { games }),
    ...(others != null && { others }),
    ...(values.seed != null && { seed: values.seed }),
    onResult: (result) => {
      console.log(formatExamResult(result))
    },
  })
}

export async function runMainCli(args = argv.slice(2)): Promise<number> {
  const [command, ...rest] = args

  if (command == null || args.includes('--help') || args.includes('-h')) {
    console.log(usage())
    return 0
  }

  try {
    if (command === 'replay') return await runReplayCli(rest)
    if (command === 'train') await runTrainCommand(rest)
    else if (command === 'exam') runExamCommand(rest)
    else throw new Error(`Unknown command "${command}".\n\n${usage()}`)
    return 0
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    return 1
  }
}

const isMain = (() => {
  const entry = argv[1]
  if (entry == null) {
    return false
  }
  return import.meta.url === pathToFileURL(entry).href
})()

if (isMain) {
  void runMainCli().then((code) => {
    if (code !== 0 && exitCode == null) {
      process.exitCode = code
    }
  })
}
