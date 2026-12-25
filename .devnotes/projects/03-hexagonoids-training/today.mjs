// What today's training score says about the fixed players, part by part.
import { env, players, mean } from './pilots.mjs'
const D = new URL(
  '../../../packages/hexagonoids-demo/dist/esm',
  import.meta.url
).href
const { buildEnvironmentOptions } = await import(
  `${D}/buildEnvironmentOptions.js`
)
const { loadScenarioBank } = await import(`${D}/data/scenarios.js`)
const { defaultProfile } = await import(`${D}/index.js`)
const { createRNG } = await import('@neat-evolution/utils')
const F = await import(
  new URL(
    '../../../packages/hexagonoids-environment/dist/esm/evaluation/calculateFitness.js',
    import.meta.url
  ).href
)
const bank = await loadScenarioBank(),
  profile = defaultProfile.config,
  base = buildEnvironmentOptions(profile, bank)
console.log('bank', bank.length)
const N = +(process.argv[2] ?? 20)
for (const [name, p] of Object.entries(players)) {
  // An AgentFn stands in for the network: the environment makes its own agent, so swap it.
  const run = (o) => {
    const E = env.createEnvironment({ ...base, ...o })
    return mean(
      Array.from({ length: N }, (_, i) => {
        const a = p.agent()
        E.agent = a
        return E.evaluate(p.executor ?? { forward: () => [0, 0, 0, 0] }, {
          rng: createRNG('fit-' + i),
        })
      })
    )
  }
  const open = {
    actionGateFloor: 1,
    turnGateFloor: 1,
    throttleGateFloor: 1,
    turnBiasGateFloor: 1,
  }
  const only = (k) => ({
    scenarioWeight: 0,
    fullGameWeight: 0,
    curriculumWeight: 0,
    [k]: 1,
    gateConfig: { ...base.gateConfig, ...open },
  })
  const m = Array.from({ length: 20 }, (_, i) =>
      env.simulateGame(
        p.agent(),
        { maxTicks: 2048, dtMs: 33, useFastThrust: true },
        'g' + i,
        p.executor
      )
    ),
    sum = {}
  for (const k of [
    'thrustFrames',
    'fireFrames',
    'leftFrames',
    'rightFrames',
    'aliveFrames',
  ])
    sum[k] = m.reduce((s, x) => s + x[k], 0)
  const g = { ...base.gateConfig },
    gates = [
      'actionDiversityGate',
      'turnGate',
      'throttleGate',
      'turnBiasGate',
    ].map((k) => `${k.replace('Gate', '')} ${F[k](sum, g).toFixed(2)}`)
  console.log(
    name.padEnd(22),
    'score',
    run({}).toFixed(3),
    '| without gates',
    run({ gateConfig: { ...base.gateConfig, ...open } }).toFixed(3),
    '= .3 scenarios',
    run(only('scenarioWeight')).toFixed(3),
    '+ .6 games',
    run(only('fullGameWeight')).toFixed(3),
    '+ .1 curriculum',
    run(only('curriculumWeight')).toFixed(3),
    '| gates in games:',
    gates.join(', ')
  )
}
