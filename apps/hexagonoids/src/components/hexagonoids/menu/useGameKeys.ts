import { onCleanup } from 'solid-js'

import { useInView } from '../canvas/GameCanvas'
import { useFrame } from '../engine/FrameProvider'
import { flightControl } from '../engine/inputBridge'
import { useInputs } from '../engine/InputBridgeProvider'
import { nextZoom } from '../frame/zoom'
import { useGameScreen } from './GameScreenProvider'
import { type MenuKey, routeKey } from './routeKey'
import { stepBack } from './screenState'

/**
 * Listens for the keyboard, for the ship and the menus alike. Use it once.
 *
 * @param container The element that holds the canvas and the menu.
 * @param onMenuKey Called with the keys that belong to the open menu.
 */
export function useGameKeys(
  container: HTMLElement,
  onMenuKey: (key: MenuKey) => void
): void {
  const { screen, send, goToNextRound } = useGameScreen()
  const inputs = useInputs()
  const { view } = useFrame()
  const inView = useInView()

  const isElsewhere = ({ target }: KeyboardEvent) =>
    target instanceof Element &&
    !container.contains(target) &&
    target.closest('a, button, input, select, textarea, [tabindex]') !== null

  /** When each key went down that is held. */
  const downSince = new Map<string, number>()

  const onKeyDown = (event: KeyboardEvent) => {
    const now = performance.now()
    if (!event.repeat) downSince.set(event.key, now)
    // The game stops when it is scrolled out of view. Let the page have its keys.
    if (!inView()) return

    const press = {
      key: event.key,
      repeat: event.repeat,
      since: downSince.get(event.key) ?? 0,
      shortcut: event.ctrlKey || event.metaKey || event.altKey,
      elsewhere: isElsewhere(event),
    }
    const route = routeKey(screen(), press, now)
    if (route.to === 'page') return
    event.preventDefault()

    if (route.to === 'ship') {
      inputs.press(event.key)
      const control = flightControl(event.key)
      if (control === 'thrust' || control === 'fire') goToNextRound()
    }
    if (route.to === 'next-round') goToNextRound()
    if (route.to === 'view') nextZoom(view)
    if (route.to === 'menu') onMenuKey(route.key)
    if (route.to === 'back') {
      const step = stepBack(screen())
      if (step !== null) send(step)
    }
  }

  const onKeyUp = (event: KeyboardEvent) => {
    inputs.release(event.key)
    downSince.delete(event.key)
    // Space clicks a focused button when it comes up. The menu has already
    // acted when it went down.
    if (event.key === ' ' && !isElsewhere(event)) event.preventDefault()
  }

  // For a mouse or a finger.
  container.addEventListener('pointerdown', goToNextRound)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  // The page gets no keyup for a key that is released in another window.
  window.addEventListener('blur', inputs.reset)
  onCleanup(() => {
    container.removeEventListener('pointerdown', goToNextRound)
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    window.removeEventListener('blur', inputs.reset)
  })
}
