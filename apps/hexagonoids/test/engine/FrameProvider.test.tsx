import type { EngineHooks } from '@heygrady/hexagonoids-engine'
import { render } from '@solidjs/web'
import { createSignal, flush, Show } from 'solid-js'
import { expect, it } from 'vite-plus/test'

import {
  EngineProvider,
  useEngineHooks,
} from '../../src/components/hexagonoids/engine/EngineProvider'
import {
  FrameProvider,
  onPicture,
  onTick,
  useTick,
} from '../../src/components/hexagonoids/engine/FrameProvider'

it('moves everything before anybody looks, and only what is still there', () => {
  const calls: string[] = []
  const [mode, setMode] = createSignal('play')
  let tick = (_milliseconds: number) => {}
  let hooks: EngineHooks = {}

  function Sound() {
    onPicture(() => calls.push('look'))
    return null
  }
  const modeThatMoves = (name: string) => () => {
    onTick((milliseconds) => calls.push(`${name} ${milliseconds}`))
    return null
  }
  const Play = modeThatMoves('play')
  const Observe = modeThatMoves('observe')
  function Canvas() {
    tick = useTick()
    hooks = useEngineHooks()
    return null
  }
  const dispose = render(
    () => (
      <EngineProvider>
        <FrameProvider>
          <Canvas />
          <Show when={mode() === 'play'}>
            <Play />
          </Show>
          <Sound />
          <Show when={mode() === 'observe'}>
            <Observe />
          </Show>
        </FrameProvider>
      </EngineProvider>
    ),
    document.body
  )
  tick(16)
  expect(calls).toEqual(['play 16', 'look'])
  // The engine asks the frame what is on screen, and what touches.
  expect(Object.keys(hooks).toSorted()).toEqual([
    'getRegenerationPosition',
    'isRockOnScreen',
    'onCollision',
    'verifyCollision',
  ])

  // A mode that comes later still moves before the sound looks.
  calls.length = 0
  setMode('observe')
  flush()
  tick(5)
  expect(calls).toEqual(['observe 5', 'look'])
  dispose()
  calls.length = 0
  tick(5)
  expect(calls).toEqual([])
})
