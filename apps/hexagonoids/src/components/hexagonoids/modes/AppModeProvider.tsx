import type { JSX } from '@solidjs/web'
import {
  type Accessor,
  createContext,
  createSignal,
  onCleanup,
  type Setter,
  useContext,
} from 'solid-js'

import type { AppMode } from '../types'

const VALID_APP_MODES = new Set<AppMode>(['play', 'observe', 'spawn-debug'])

interface AppModeContextValue {
  appMode: Accessor<AppMode>
  /** Change the mode, and the page's address with it. */
  setAppMode: (mode: AppMode) => void
  /**
   * Called in the event that changes the mode, also for the browser's Back
   * button. Solid does not let an effect change the game, but an event may.
   */
  onAppModeChange: (listener: () => void) => void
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

const AppModeContext = createContext<AppModeContextValue | null>(null)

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
  const [appMode, setAppMode] = createSignal<AppMode>(
    () =>
      props.initialAppMode ??
      (typeof window !== 'undefined'
        ? getAppModeFromPathname(window.location.pathname)
        : undefined) ??
      'play'
  )
  // The progress of one visit to observe mode. It reads the mode, so Solid sets it back to its
  // first value when the mode changes.
  const createProgress = <T extends number | object | null>(first: T) =>
    createSignal<T>(() => {
      appMode()
      return first
    })
  const [observeTrainingGeneration, setObserveTrainingGeneration] =
    createProgress<number>(1)
  const [observeTrainingElapsedSeconds, setObserveTrainingElapsedSeconds] =
    createProgress<number>(0)
  const [observeRunningGeneration, setObserveRunningGeneration] =
    createProgress<number | null>(null)
  const [observeRunningFitness, setObserveRunningFitness] = createProgress<
    number | null
  >(null)
  const [observeSummary, setObserveSummary] = createProgress<{
    generations: number
    bestGeneration: number
    bestFitness: number
  } | null>(null)

  const listeners = new Set<() => void>()
  const onAppModeChange = (listener: () => void) => {
    listeners.add(listener)
    onCleanup(() => {
      listeners.delete(listener)
    })
  }

  const changeMode = (mode: AppMode) => {
    if (mode === appMode()) return
    setAppMode(mode)
    for (const listener of listeners) listener()
  }

  const setAppModeWithUrl = (mode: AppMode) => {
    changeMode(mode)
    if (typeof window !== 'undefined') {
      const pathname = getPathnameForAppMode(mode)
      if (window.location.pathname !== pathname) {
        window.history.pushState({}, '', pathname)
      }
    }
  }

  if (typeof window !== 'undefined') {
    const handlePopState = () => {
      changeMode(getAppModeFromPathname(window.location.pathname) ?? 'play')
    }

    window.addEventListener('popstate', handlePopState)
    onCleanup(() => {
      window.removeEventListener('popstate', handlePopState)
    })
  }

  return (
    <AppModeContext
      value={{
        appMode,
        setAppMode: setAppModeWithUrl,
        onAppModeChange,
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
    </AppModeContext>
  )
}
