# Browser worker modules

These tiny modules give Vite static import boundaries for dependencies that are
hydrated inside neat-js workers. The browser adapter discovers them with
`import.meta.glob('./modules/*.ts')` and converts the generated import functions
to resolved module specifiers.

## Naming contract

- `<Algorithm>AlgorithmModuleSpecifier.ts` re-exports one built-in algorithm;
- `taskModuleSpecifier.ts` re-exports the task's `createEnvironment`;
- `createExecutorModuleSpecifier.ts` re-exports the default executor factory;
- `createExecutorBackpropModuleSpecifier.ts` re-exports the trainable executor;
- `ppoAgentModuleSpecifier.ts` re-exports the PPO `createAgent` factory.

`resolveBrowserWorkerModuleSpecifiers()` validates that the algorithm, task,
and default executor modules were found. `createBrowserWorkerConfig()` then
returns the task module specifier and a validated workers backend for
`EvolutionSession`:

```ts
const modules = import.meta.glob('./modules/*.ts')
const workerConfig = createBrowserWorkerConfig(
  modules,
  algorithmName,
  threadCount,
  'Hexagonoids training'
)

const session = new EvolutionSession({
  algorithm: { name: algorithmName },
  task: {
    kind: 'module',
    descriptor: environment,
    moduleSpecifier: workerConfig.taskModuleSpecifier,
  },
  learner: createModuleLearnerConfig({
    moduleSpecifier: workerConfig.ppoAgentModuleSpecifier!,
    inheritance: 'lamarckian',
    options: ppoOptions,
  }),
  evaluation: {
    schedule: { kind: 'independent' },
    backend: {
      ...workerConfig.backend,
      executorModuleSpecifier:
        workerConfig.executorBackpropModuleSpecifier,
    },
  },
})
```

The explicit files are intentional. Vite must see each dynamic import target at
build time; a bare package name assembled at runtime is not sufficient for a
worker bundle. Node consumers can pass package names or absolute module
specifiers directly and do not need these wrappers.

When adding a worker-hydrated dependency, add one wrapper with a unique
`*ModuleSpecifier.ts` name, teach
`resolveBrowserWorkerModuleSpecifiers()` its semantic field, and add a browser
smoke test that constructs and terminates the session.
