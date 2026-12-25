/** What the player is doing. `tool` is observe mode or spawn debug. */
export type Phase = 'title' | 'playing' | 'paused' | 'game-over' | 'tool'

/** A screen that opens over the main menu or the game-over screen. */
export type SubScreen = 'high-scores' | 'settings' | 'initials'

/** Everything that decides what is on screen, and who gets the keys. */
export interface ScreenState {
  phase: Phase
  sub: SubScreen | null
  /** The screen that was just closed, so the menu can go back to its row. */
  from: SubScreen | null
  /** The final score, once the game is over. */
  score: number
  /**
   * After a game that made the high-score list: its row, counted from zero. The
   * list then stands in for the game-over screen.
   */
  newRow: number | null
  /** Menus ignore keys until this time. */
  quietUntil: number
}

export type ScreenEvent =
  | { type: 'start' | 'pause' | 'resume' | 'back' | 'quit' }
  | { type: 'open'; sub: 'high-scores' | 'settings' }
  | { type: 'end'; score: number; madeTheList: boolean; at: number }
  | { type: 'initials-saved'; row: number | null }
  | { type: 'open-tool' | 'close-tool' }

/** How long keys that were held or tapped in the game cannot pick anything. */
export const GAME_OVER_QUIET_MS = 1000

export function screenAt(phase: Phase): ScreenState {
  return {
    phase,
    sub: null,
    from: null,
    score: 0,
    newRow: null,
    quietUntil: 0,
  }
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
  const atMenu = sub === null && phase !== 'playing' && phase !== 'tool'

  switch (event.type) {
    case 'start':
      // A paused game must end first, so that its score counts.
      return atMenu && phase !== 'paused' ? screenAt('playing') : state
    case 'pause':
      return phase === 'playing' ? screenAt('paused') : state
    case 'resume':
      return atMenu && phase === 'paused' ? screenAt('playing') : state
    case 'end':
      return phase === 'playing' || (atMenu && phase === 'paused')
        ? {
            ...screenAt('game-over'),
            sub: event.madeTheList ? 'initials' : null,
            score: event.score,
            // In a pause nobody is flying, so no key can come from the game.
            quietUntil: phase === 'playing' ? event.at + GAME_OVER_QUIET_MS : 0,
          }
        : state
    case 'initials-saved':
      return sub === 'initials'
        ? { ...state, sub: null, newRow: event.row }
        : state
    case 'open':
      return atMenu && phase !== 'game-over'
        ? { ...state, sub: event.sub }
        : state
    case 'back':
      return sub === 'high-scores' || sub === 'settings'
        ? { ...state, sub: null, from: sub }
        : state
    case 'quit':
      return atMenu && phase === 'game-over' ? screenAt('title') : state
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
    case 'game-over':
      return { type: 'quit' }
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
