import type { EngineHooks } from '@heygrady/hexagonoids-engine'
import { render } from '@solidjs/web'
import { createSignal, flush, Show } from 'solid-js'
import { afterEach, expect, it, vi } from 'vite-plus/test'
import {
  EngineProvider,
  useEngineEvent,
  useEngineHooks,
} from '../../src/components/hexagonoids/engine/EngineProvider'

let dispose = () => {}
afterEach(() => dispose())

it('lets several components follow one engine event', () => {
  let hooks: EngineHooks = {}
  const graphics = vi.fn()
  const sound = vi.fn()
  const [mounted, setMounted] = createSignal(true)
  const Hooks = () => {
    hooks = useEngineHooks()
    return null
  }
  const Listener = (props: { listener: (id: string) => void }) => {
    useEngineEvent('onPlayerDied', (id) => props.listener(id))
    return null
  }
  dispose = render(
    () => (
      <EngineProvider>
        <Hooks />
        <Listener listener={graphics} />
        <Show when={mounted()}>
          <Listener listener={sound} />
        </Show>
      </EngineProvider>
    ),
    document.body
  )
  flush()

  hooks.onPlayerDied?.('player-1')
  setMounted(false)
  flush()
  hooks.onPlayerDied?.('player-1')

  expect(graphics).toHaveBeenCalledTimes(2)
  expect(sound).toHaveBeenCalledExactlyOnceWith('player-1')
})
