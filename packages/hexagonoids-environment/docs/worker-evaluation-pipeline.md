# Worker evaluation pipeline

Hexagonoids is an evaluation task. It owns simulation and reward semantics, but
does not own worker transport or select a learning algorithm.

## Ownership

| Layer | Responsibility |
| --- | --- |
| `EvolutionSession` | Population, evolution lifecycle, task/learner/backend composition, and shutdown. |
| Evaluation schedule | Independent pages or semantic groups and stable result ordering. |
| Worker evaluator | Worker hydration, task execution, correlated outcomes, and evaluation transactions. |
| `worker-runtime` | Worker pool, RPC, deadlines, cancellation, and transport. |
| Hexagonoids task | Scenario sampling, simulation, reward, fitness, and task telemetry. |
| Step agent | Action selection, transition learning, episode boundaries, and optional Lamarckian writeback. |

The task and learner receive transport-neutral evaluation contexts. Neither can
send worker messages directly.

## Session configuration

The session configuration names each independently hydrated module:

```ts
import {
  createModuleLearnerConfig,
  EvolutionSession,
} from '@neat-evolution/evolution-session'

const session = new EvolutionSession({
  algorithm: { name: 'NEAT' },
  task: {
    kind: 'module',
    descriptor: environment,
    moduleSpecifier: '@heygrady/hexagonoids-environment',
  },
  learner: createModuleLearnerConfig({
    moduleSpecifier: '@neat-evolution/rl-core/ppo',
    inheritance: 'lamarckian',
    options: ppoOptions,
  }),
  evaluation: {
    schedule: { kind: 'independent' },
    backend: {
      kind: 'workers',
      threadCount,
    },
  },
})
```

`EvolutionSession` derives the built-in algorithm module from `algorithm.name`
and selects the trainable executor whenever a learner is present. The browser
supplies Vite-resolved URLs as explicit overrides because its worker modules
must be bundled URLs. Node training can use package names or absolute module
specifiers. There is no generic pathname bag and no worker-specific field on
the environment contract.

## Hydration and evaluation

For each worker:

1. The worker evaluator imports the algorithm, task factory, executor factory,
   and optional learner factory.
2. It constructs the task with `EnvironmentRuntimeOptions` containing
   `createAgent` and serializable `agentOptions`.
3. The schedule submits an independent page. Each member still receives its
   own executor, task lifecycle context, deterministic RNG stream, finalizers,
   telemetry, and writeback slot.
4. `HexagonoidsEnvironment.evaluate()` creates the injected agent, or the
   vanilla step agent when no learner is configured.
5. Simulation calls the agent through observation, action, reward, and episode
   boundaries, then calls `agent.finalize()` before returning fitness.
6. The worker returns a correlated outcome. It never mutates the inherited
   genome directly.

The parent collects a complete generation into an evaluation transaction.
Only `commit()` applies staged Lamarckian updates and publishes telemetry;
errors, incomplete results, or cancellation abort the transaction.

## Inheritance policy

Inheritance is declared by the session, not hidden in learner options:

- `baldwinian` learns during one evaluation but does not write parameters back;
- `lamarckian` stages one complete, revisioned owned-parameter update for the
  evaluated genome;
- no learner means ordinary evolutionary evaluation.

For HyperNEAT, ES-HyperNEAT, and DES-HyperNEAT, writeback targets the indirect
parameter owners established by neat-js. The eager Project 07 transaction
baseline rebuilds the derived phenotype at a coherent update boundary; cadence
optimization is deliberately separate from this task pipeline.

## Browser modules

The application wrappers under
`modes/training/modules/*ModuleSpecifier.ts` exist so Vite can discover dynamic
worker imports statically. `createBrowserWorkerConfig()` validates the resolved
algorithm, task, and executor module specifiers and attaches the evaluator and
reproducer worker script URLs. See that directory's README for the naming
contract.
