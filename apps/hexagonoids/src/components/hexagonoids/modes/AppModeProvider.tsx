import {
  type Accessor,
  createContext,
  createSignal,
  type JSX,
  onCleanup,
  type Setter,
  useContext,
} from 'solid-js'

import type { AppMode } from '../types'

const VALID_APP_MODES = new Set<AppMode>(['play', 'observe', 'spawn-debug'])

interface AppModeContextValue {
  appMode: Accessor<AppMode>
  setAppMode: Setter<AppMode>
  observeTrainingGeneration: Accessor<number>
  setObserveTrainingGeneration: Setter<number>
  observeTrainingElapsedSeconds: Accessor<number>
  setObserveTrainingElapsedSeconds: Setter<number>
  observeRunningGeneration: Accessor<number | null>
  setObserveRunningGeneration: Setter<number | null>
  observeRunningFitness: Accessor<number | null>
  setObserveRunningFitness: Setter<number | null>
  observeSummary: Accessor<{
    generations: number
    bestGeneration: number
    bestFitness: number
  } | null>
  setObserveSummary: Setter<{
    generations: number
    bestGeneration: number
    bestFitness: number
  } | null>
}

const AppModeContext = createContext<AppModeContextValue>()

function getAppModeFromPathname(pathname: string): AppMode | undefined {
  const [, first, second] = pathname.split('/')
  if (first !== 'mode' || second == null) return undefined
  return VALID_APP_MODES.has(second as AppMode)
    ? (second as AppMode)
    : undefined
}

function getPathnameForAppMode(mode: AppMode): string {
  return mode === 'play' ? '/' : `/mode/${mode}`
}

export function useAppMode(): AppModeContextValue {
  const ctx = useContext(AppModeContext)
  if (ctx == null) {
    throw new Error('useAppMode: must be inside AppModeProvider')
  }
  return ctx
}

export function AppModeProvider(props: {
  children: JSX.Element
  initialAppMode?: AppMode
}) {
  const initialAppMode =
    props.initialAppMode ??
    (typeof window !== 'undefined'
      ? getAppModeFromPathname(window.location.pathname)
      : undefined) ??
    'play'
  const [appMode, setAppMode] = createSignal<AppMode>(initialAppMode)
  const [observeTrainingGeneration, setObserveTrainingGeneration] =
    createSignal(1)
  const [observeTrainingElapsedSeconds, setObserveTrainingElapsedSeconds] =
    createSignal(0)
  const [observeRunningGeneration, setObserveRunningGeneration] = createSignal<
    number | null
  >(null)
  const [observeRunningFitness, setObserveRunningFitness] = createSignal<
    number | null
  >(null)
  const [observeSummary, setObserveSummary] = createSignal<{
    generations: number
    bestGeneration: number
    bestFitness: number
  } | null>(null)

  const setAppModeWithUrl: Setter<AppMode> = (value) => {
    let nextMode = appMode()
    setAppMode((prev) => {
      nextMode = typeof value === 'function' ? value(prev) : value
      return nextMode
    })

    if (typeof window !== 'undefined') {
      const nextPathname = getPathnameForAppMode(nextMode)
      if (window.location.pathname !== nextPathname) {
        window.history.pushState({}, '', nextPathname)
      }
    }

    return nextMode
  }

  if (typeof window !== 'undefined') {
    const handlePopState = () => {
      const mode = getAppModeFromPathname(window.location.pathname) ?? 'play'
      setAppMode(mode)
    }

    window.addEventListener('popstate', handlePopState)
    onCleanup(() => {
      window.removeEventListener('popstate', handlePopState)
    })
  }

  return (
    <AppModeContext.Provider
      value={{
        appMode,
        setAppMode: setAppModeWithUrl,
        observeTrainingGeneration,
        setObserveTrainingGeneration,
        observeTrainingElapsedSeconds,
        setObserveTrainingElapsedSeconds,
        observeRunningGeneration,
        setObserveRunningGeneration,
        observeRunningFitness,
        setObserveRunningFitness,
        observeSummary,
        setObserveSummary,
      }}
    >
      {props.children}
    </AppModeContext.Provider>
  )
}
