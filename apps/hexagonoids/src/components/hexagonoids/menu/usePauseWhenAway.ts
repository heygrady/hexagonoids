import { onCleanup } from 'solid-js'

import { useGameScreen } from './GameScreenProvider'

/**
 * Pauses the game when the player goes to another window or tab. It stays paused until the player goes on. The world behind the
 * result of the arena stands still too, or the pilots there would learn all day. It goes on when the player is back.
 *
 * Without a game to pause, nothing happens.
 */
export function usePauseWhenAway(): void {
  const { send, setAway } = useGameScreen()
  const leave = () => {
    setAway(true)
    send({ type: 'pause' })
  }
  const comeBack = () => setAway(false)
  const changeTab = () => {
    if (document.hidden) leave()
    else if (document.hasFocus()) comeBack()
  }

  window.addEventListener('blur', leave)
  window.addEventListener('focus', comeBack)
  document.addEventListener('visibilitychange', changeTab)
  onCleanup(() => {
    window.removeEventListener('blur', leave)
    window.removeEventListener('focus', comeBack)
    document.removeEventListener('visibilitychange', changeTab)
  })
}
