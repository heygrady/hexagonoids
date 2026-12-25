/** What the player is doing. `tool` is observe mode or spawn debug. */
export type Phase = 'title' | 'playing' | 'paused' | 'tool'

/** A screen on top of the main menu. It always leads back there. */
export type SubScreen = 'high-scores' | 'settings' | 'initials'

export interface LastGame {
  score: number
  /** Its row on the high-score list, counted from zero. Null if it has none. */
  row: number | null
}

/** Everything that decides what is on screen, and who gets the keys. */
export interface ScreenState {
  phase: Phase
  sub: SubScreen | null
  /** The screen that was just closed, so the menu can go back to its row. */
  from: SubScreen | null
  /** Shown under the title until the next game. Null when nothing was scored. */
  lastGame: LastGame | null
  /** Menus ignore keys until this time. */
  quietUntil: number
}

export type ScreenEvent =
  | { type: 'start' | 'pause' | 'resume' | 'back' }
  | { type: 'open'; sub: 'high-scores' | 'settings' }
  | { type: 'end'; score: number; madeTheList: boolean; at: number }
  | { type: 'initials-saved'; row: number | null }
  | { type: 'open-tool' | 'close-tool' }

/** How long the menu ignores keys that were meant for the game. */
export const QUIET_MS = 500

export function screenAt(phase: Phase): ScreenState {
  return { phase, sub: null, from: null, lastGame: null, quietUntil: 0 }
}

/**
 * The screen after an event. An event that makes no sense now, such as a pause
 * on the title screen, gives back the same object.
 */
export function nextScreen(
  state: ScreenState,
  event: ScreenEvent
): ScreenState {
  const { phase, sub } = state
  const atMainMenu = sub === null && !isFlying(state)

  switch (event.type) {
    case 'start':
      return atMainMenu && phase === 'title' ? screenAt('playing') : state
    case 'pause':
      return phase === 'playing' ? screenAt('paused') : state
    case 'resume':
      return atMainMenu && phase === 'paused' ? screenAt('playing') : state
    case 'end': {
      if (phase !== 'playing' && !(atMainMenu && phase === 'paused')) {
        return state
      }
      return {
        ...screenAt('title'),
        sub: event.madeTheList ? 'initials' : null,
        lastGame: event.score > 0 ? { score: event.score, row: null } : null,
        // In a pause nobody is flying, so no key can be meant for the game.
        quietUntil: phase === 'playing' ? event.at + QUIET_MS : 0,
      }
    }
    case 'initials-saved':
      return sub === 'initials' && state.lastGame !== null
        ? {
            ...state,
            sub: null,
            lastGame: { ...state.lastGame, row: event.row },
          }
        : state
    case 'open':
      return atMainMenu ? { ...state, sub: event.sub } : state
    case 'back':
      return sub === 'high-scores' || sub === 'settings'
        ? { ...state, sub: null, from: sub }
        : state
    case 'open-tool':
      return phase === 'tool' ? state : screenAt('tool')
    case 'close-tool':
      return phase === 'tool' ? screenAt('title') : state
  }
}

/**
 * One step back, which is what Escape does. Null when there is nowhere to go.
 * The initials screen has none, because leaving it would lose the score.
 */
export function stepBack({ phase, sub }: ScreenState): ScreenEvent | null {
  if (sub === 'initials') return null
  if (sub !== null) return { type: 'back' }
  switch (phase) {
    case 'playing':
      return { type: 'pause' }
    case 'paused':
      return { type: 'resume' }
    case 'tool':
      return { type: 'close-tool' }
    case 'title':
      return null
  }
}

/** Whether the keys fly the ship. Otherwise a menu is open and gets them. */
export function isFlying({ phase }: ScreenState): boolean {
  return phase === 'playing' || phase === 'tool'
}
