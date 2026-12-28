import { flightControl } from '../engine/inputBridge'
import { isFlying, type ScreenState } from './screenState'

export interface KeyPress {
  key: string
  /** The key is held down and the system is repeating it. */
  repeat: boolean
  /** When it went down. A key that is held keeps this time. */
  since: number
  /** Ctrl, Alt or Command is down, so this is a shortcut. */
  shortcut: boolean
  /** The focus is on a link or a field elsewhere on the page. */
  elsewhere: boolean
  /** The camera is on the map of the worlds. */
  onMap: boolean
}

/** What a key means in a menu. */
export type MenuKey =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'choose'
  | 'erase'
  | 'leave'
  | { letter: string }

export type KeyRoute =
  /** Not a key of ours. The browser does what it always does. */
  | { to: 'page' }
  /** Our key, but it does nothing right now. */
  | { to: 'nobody' }
  | { to: 'ship' }
  /** Past the board of the arena. In the middle of a round it does nothing. */
  | { to: 'skip-board' }
  /** Look from closer or from further away. */
  | { to: 'view' }
  /** On the map: to the next world towards the sun or away from it, or down to this one. */
  | { to: 'map'; go: 'left' | 'right' | 'down' }
  | { to: 'back' }
  | { to: 'menu'; key: MenuKey }

const MENU_KEYS: Record<string, MenuKey> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Enter: 'choose',
  ' ': 'choose',
}

/** The other flight keys do the same, where nothing needs typing. */
const LIST_KEYS: Record<string, MenuKey> = {
  w: 'up',
  s: 'down',
  a: 'left',
  d: 'right',
}

function menuKeyFor(key: string, typing: boolean): MenuKey | undefined {
  const menuKey = MENU_KEYS[key]
  if (menuKey !== undefined) return menuKey
  if (!typing) return LIST_KEYS[key.toLowerCase()]
  if (key === 'Backspace') return 'erase'
  return /^[a-z]$/i.test(key) ? { letter: key.toUpperCase() } : undefined
}

/** In many games this key changes the view. No screen speaks of it. */
const VIEW_KEY = 'v'

/** Whether a key means something in a game. */
const isOurs = (key: string): boolean =>
  flightControl(key) !== undefined ||
  key === 'Enter' ||
  key.toLowerCase() === VIEW_KEY

/** Holding one of these moves on and on. Every other key counts once. */
const REPEATING: ReadonlySet<MenuKey> = new Set(['up', 'down', 'left', 'right'])

/** Decides who gets a key. This is the only place that does. */
export function routeKey(
  screen: ScreenState,
  press: KeyPress,
  now: number
): KeyRoute {
  if (press.shortcut) return { to: 'page' }

  if (press.key === 'Escape') {
    if (press.repeat || now < screen.quietUntil) return { to: 'nobody' }
    // Escape keeps the score too, with the initials that are showing.
    return screen.sub === 'initials'
      ? { to: 'menu', key: 'leave' }
      : { to: 'back' }
  }

  if (isFlying(screen)) {
    // On the way to the next world of a campaign nobody flies, and the camera knows where to go.
    if (press.onMap && screen.game !== 'overseer') {
      return { to: isOurs(press.key) ? 'nobody' : 'page' }
    }
    if (press.key.toLowerCase() === VIEW_KEY) {
      return { to: press.repeat ? 'nobody' : 'view' }
    }
    const hasBoards = screen.phase === 'playing' && screen.game !== 'overseer'
    if (press.key === 'Enter' && hasBoards) {
      return { to: press.repeat ? 'nobody' : 'skip-board' }
    }
    const control = flightControl(press.key)
    if (control === undefined) return { to: 'page' }
    if (press.onMap) {
      if (press.repeat || control === 'fire') return { to: 'nobody' }
      return { to: 'map', go: control === 'thrust' ? 'down' : control }
    }
    // Watch mode has no player ship to fly.
    if (screen.game === 'overseer') return { to: 'nobody' }
    // A key that was already down when a menu closed must be pressed again.
    return { to: press.repeat ? 'nobody' : 'ship' }
  }

  const key = menuKeyFor(press.key, screen.sub === 'initials')
  if (key === undefined || press.elsewhere) return { to: 'page' }
  // It must go down again after the lock, also if it repeats.
  const isLocked = press.since < screen.lockedUntil
  if (isLocked || (press.repeat && !REPEATING.has(key))) return { to: 'nobody' }
  return { to: 'menu', key }
}
