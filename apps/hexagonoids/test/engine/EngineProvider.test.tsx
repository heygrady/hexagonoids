import type { EngineHooks } from '@heygrady/hexagonoids-engine'
import { render } from '@solidjs/testing-library'
import { createSignal, Show } from 'solid-js'
import { expect, it, vi } from 'vite-plus/test'
import {
  EngineProvider,
  useEngineEvent,
  useEngineHooks,
} from '../../src/components/hexagonoids/engine/EngineProvider'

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
    useEngineEvent('onPlayerDied', props.listener)
    return null
  }
  render(() => (
    <EngineProvider>
      <Hooks />
      <Listener listener={graphics} />
      <Show when={mounted()}>
        <Listener listener={sound} />
      </Show>
    </EngineProvider>
  ))

  hooks.onPlayerDied?.('player-1')
  setMounted(false)
  hooks.onPlayerDied?.('player-1')

  expect(graphics).toHaveBeenCalledTimes(2)
  expect(sound).toHaveBeenCalledExactlyOnceWith('player-1')
})
