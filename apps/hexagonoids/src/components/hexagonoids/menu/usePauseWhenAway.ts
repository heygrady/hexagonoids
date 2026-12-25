import { onCleanup } from 'solid-js'

import { useGameScreen } from './GameScreenProvider'

/**
 * Pauses the game when the player goes to another window or tab. It stays
 * paused until the player goes on. Without a game to pause, nothing happens.
 */
export function usePauseWhenAway(): void {
  const { send } = useGameScreen()
  const pause = () => send({ type: 'pause' })
  const pauseWhenHidden = () => {
    if (document.hidden) pause()
  }

  window.addEventListener('blur', pause)
  document.addEventListener('visibilitychange', pauseWhenHidden)
  onCleanup(() => {
    window.removeEventListener('blur', pause)
    document.removeEventListener('visibilitychange', pauseWhenHidden)
  })
}
