import type { WorkerEvaluationBackendConfig } from '@neat-evolution/evolution-session'
// eslint-disable-next-line import/default
import workerEvaluatorScriptUrl from '@neat-evolution/worker-evaluator/workerEvaluatorScript?worker&url'
// eslint-disable-next-line import/default
import workerReproducerScriptUrl from '@neat-evolution/worker-reproducer/workerReproducerScript?worker&url'

export interface BrowserWorkerModules {
  [key: string]: () => Promise<unknown>
}

export interface BrowserWorkerModuleSpecifiers {
  algorithmModuleSpecifier: string
  taskModuleSpecifier: string
  executorModuleSpecifier: string
  executorBackpropModuleSpecifier?: string
  ppoAgentModuleSpecifier?: string
}

const extractModuleSpecifier = (
  key: string,
  importFn: () => Promise<unknown>
): string => {
  const fnString = importFn.toString()
  const importMatch = fnString.match(/import\(["']([^"']+)["']\)/)
  if (importMatch != null) {
    return new URL(importMatch[1], import.meta.url).href
  }
  return new URL(key, import.meta.url).href
}

export function resolveBrowserWorkerModuleSpecifiers(
  modules: BrowserWorkerModules,
  algorithmName: string,
  scopeLabel: string
): BrowserWorkerModuleSpecifiers {
  const specifiers: BrowserWorkerModuleSpecifiers = {
    algorithmModuleSpecifier: '',
    taskModuleSpecifier: '',
    executorModuleSpecifier: '',
  }
  const algorithmKey = `${algorithmName}AlgorithmModuleSpecifier`

  for (const [key, importFn] of Object.entries(modules)) {
    if (key.includes(algorithmKey)) {
      specifiers.algorithmModuleSpecifier = extractModuleSpecifier(
        key,
        importFn
      )
    } else if (key.includes('taskModuleSpecifier')) {
      specifiers.taskModuleSpecifier = extractModuleSpecifier(key, importFn)
    } else if (key.includes('createExecutorBackpropModuleSpecifier')) {
      specifiers.executorBackpropModuleSpecifier = extractModuleSpecifier(
        key,
        importFn
      )
    } else if (key.includes('ppoAgentModuleSpecifier')) {
      specifiers.ppoAgentModuleSpecifier = extractModuleSpecifier(key, importFn)
    } else if (key.includes('createExecutorModuleSpecifier')) {
      specifiers.executorModuleSpecifier = extractModuleSpecifier(key, importFn)
    }
  }

  for (const [name, value] of Object.entries(specifiers)) {
    if (value.length === 0) {
      throw new Error(`${scopeLabel}: missing ${name}`)
    }
  }
  return specifiers
}

export function createBrowserWorkerConfig(
  modules: BrowserWorkerModules,
  algorithmName: string,
  threadCount: number,
  scopeLabel: string
): {
  taskModuleSpecifier: string
  backend: WorkerEvaluationBackendConfig
  executorBackpropModuleSpecifier?: string
  ppoAgentModuleSpecifier?: string
} {
  const specifiers = resolveBrowserWorkerModuleSpecifiers(
    modules,
    algorithmName,
    scopeLabel
  )

  return {
    taskModuleSpecifier: specifiers.taskModuleSpecifier,
    backend: {
      kind: 'workers',
      algorithmModuleSpecifier: specifiers.algorithmModuleSpecifier,
      executorModuleSpecifier: specifiers.executorModuleSpecifier,
      evaluatorWorkerScriptUrl: workerEvaluatorScriptUrl,
      reproducerWorkerScriptUrl: workerReproducerScriptUrl,
      threadCount,
    },
    ...(specifiers.executorBackpropModuleSpecifier != null
      ? {
          executorBackpropModuleSpecifier:
            specifiers.executorBackpropModuleSpecifier,
        }
      : {}),
    ...(specifiers.ppoAgentModuleSpecifier != null
      ? { ppoAgentModuleSpecifier: specifiers.ppoAgentModuleSpecifier }
      : {}),
  }
}
