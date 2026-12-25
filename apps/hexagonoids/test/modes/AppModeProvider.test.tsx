import { render } from '@solidjs/web'
import { screen } from '@testing-library/dom'
import { flush } from 'solid-js'
import { afterEach, describe, expect, it } from 'vite-plus/test'
import {
  AppModeProvider,
  useAppMode,
} from '../../src/components/hexagonoids/modes/AppModeProvider'

function CurrentMode() {
  const { appMode } = useAppMode()
  return <output>{appMode()}</output>
}

let dispose = () => {}

function renderAt(pathname: string) {
  window.history.replaceState({}, '', pathname)
  dispose = render(
    () => (
      <AppModeProvider>
        <CurrentMode />
      </AppModeProvider>
    ),
    document.body
  )
  return screen.getByRole('status').textContent
}

describe('AppModeProvider', () => {
  afterEach(() => {
    dispose()
    window.history.replaceState({}, '', '/')
  })

  it.each([
    ['/', 'play'],
    ['/mode/observe', 'observe'],
    ['/mode/spawn-debug', 'spawn-debug'],
  ])('opens %s in %s mode', (pathname, mode) => {
    expect(renderAt(pathname)).toBe(mode)
  })

  it.each(['/mode/record', '/mode/playback', '/mode/unknown'])(
    'falls back to normal play for %s',
    (pathname) => {
      expect(renderAt(pathname)).toBe('play')
    }
  )

  it('starts the observe progress again when the mode changes', () => {
    let context: ReturnType<typeof useAppMode> | undefined
    const Observer = () => {
      context = useAppMode()
      return <output>{context.observeTrainingGeneration()}</output>
    }
    dispose = render(
      () => (
        <AppModeProvider initialAppMode="observe">
          <Observer />
        </AppModeProvider>
      ),
      document.body
    )
    const generation = screen.getByRole('status')

    context?.setObserveTrainingGeneration(7)
    flush()
    expect(generation.textContent).toBe('7')

    context?.setAppMode('play')
    flush()
    expect(generation.textContent).toBe('1')
  })

  it('falls back to normal play when history returns to a removed mode', () => {
    renderAt('/mode/observe')
    window.history.replaceState({}, '', '/mode/record')
    window.dispatchEvent(new PopStateEvent('popstate'))
    flush()
    expect(screen.getByRole('status').textContent).toBe('play')
  })
})
