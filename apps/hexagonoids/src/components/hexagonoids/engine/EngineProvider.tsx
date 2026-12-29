import type { EngineHooks, EngineInstance } from '@heygrady/hexagonoids-engine'
import type { WasmGameRuntime } from '@heygrady/hexagonoids-environment'
import type { JSX } from '@solidjs/web'
import {
  createContext,
  createSignal,
  onCleanup,
  Show,
  useContext,
} from 'solid-js'

import { worldOfPage } from '../worlds/worldOfPage'
import { showTitleWorldOnEngine } from './titleWorld'
import {
  createWasmEngine,
  getWasmGameRuntimeSync,
  isWasmEngine,
  preloadWasmGameRuntime,
} from './wasmEngine'

interface EngineContextValue {
  engine: EngineInstance
  hooks: EngineHooks
}

const EngineContext = createContext<EngineContextValue | null>(null)

const useEngineContext = (): EngineContextValue => {
  const context = useContext(EngineContext)
  if (context == null) {
    throw new Error('useEngine: must be inside EngineProvider')
  }
  return context
}

/** The game. It is a plain object, so Solid does not see it change. Read it when something happens, or in `onTick`. */
export const useEngine = (): EngineInstance => useEngineContext().engine

/** Access the mutable engine hooks object to set late-bound callbacks. */
export const useEngineHooks = (): EngineHooks => useEngineContext().hooks

/** Hooks that report something and expect no answer. */
type EngineEvent = Extract<keyof EngineHooks, `on${string}`>

/**
 * Listen for something that happens in the game, until the component unmounts.
 *
 * Each engine hook holds one function. This keeps the listeners that are already
 * there, so graphics and sound can follow the same event.
 */
export function useEngineEvent<Name extends EngineEvent>(
  name: Name,
  listener: NonNullable<EngineHooks[Name]>
): void {
  const hooks = useEngineHooks()
  const previous = hooks[name]
  let active = true
  onCleanup(() => {
    active = false
  })

  const call = (...args: unknown[]) => {
    ;(previous as ((...args: unknown[]) => void) | undefined)?.(...args)
    if (active) (listener as (...args: unknown[]) => void)(...args)
  }
  hooks[name] = call as EngineHooks[Name]
}

export interface EngineProviderProps {
  children: JSX.Element
}

function makeEngineContext(runtime: WasmGameRuntime): EngineContextValue {
  const hooks: EngineHooks = {}
  const engine = createWasmEngine({
    hooks,
    world: worldOfPage(),
    runtime,
  })
  showTitleWorldOnEngine(engine)
  onCleanup(() => {
    if (isWasmEngine(engine)) engine.dispose()
  })
  return { engine, hooks }
}

export function EngineProvider(props: EngineProviderProps) {
  const syncRuntime = getWasmGameRuntimeSync()
  const [context, setContext] = createSignal<EngineContextValue | null>(
    syncRuntime !== null ? makeEngineContext(syncRuntime) : null
  )
  let disposed = false
  onCleanup(() => {
    disposed = true
  })
  if (syncRuntime === null) {
    void preloadWasmGameRuntime().then((runtime) => {
      if (!disposed) setContext(makeEngineContext(runtime))
    })
  }

  return (
    <Show when={context()} keyed>
      {(ready) => <EngineContext value={ready}>{props.children}</EngineContext>}
    </Show>
  )
}
