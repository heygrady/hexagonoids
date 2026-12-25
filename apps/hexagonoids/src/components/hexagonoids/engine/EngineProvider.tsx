import type { EngineHooks } from '@heygrady/hexagonoids-engine'
import {
  createReactiveEngine,
  GameStateContext,
} from '@heygrady/hexagonoids-engine/solid'
import { createContext, type JSX, onCleanup, useContext } from 'solid-js'

const EngineHooksContext = createContext<EngineHooks>()

/** Access the mutable engine hooks object to set late-bound callbacks. */
export const useEngineHooks = (): EngineHooks => {
  const ctx = useContext(EngineHooksContext)
  if (ctx == null) {
    throw new Error('useEngineHooks: must be inside EngineProvider')
  }
  return ctx
}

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

export function EngineProvider(props: EngineProviderProps) {
  const hooks: EngineHooks = {}
  const engine = createReactiveEngine({ mode: 'single' }, hooks)

  return (
    <EngineHooksContext.Provider value={hooks}>
      <GameStateContext.Provider value={engine}>
        {props.children}
      </GameStateContext.Provider>
    </EngineHooksContext.Provider>
  )
}
