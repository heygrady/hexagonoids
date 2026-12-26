/** What the player is doing. `tool` is observe mode or spawn debug. */
export type Phase = 'title' | 'playing' | 'paused' | 'tool'

/** The games that a player can start. Each has its own high scores. */
export type GameType = 'play' | 'arena'

/** A screen on top of the main menu. It always leads back there. */
export type SubScreen = 'arena' | 'high-scores' | 'settings' | 'initials'

export interface LastGame {
  score: number
  /** Its row on the high-score list, counted from zero. Null if it has none. */
  row: number | null
}

/** Everything that decides what is on screen, and who gets the keys. */
export interface ScreenState {
  phase: Phase
  /** The game that runs, or that ran last. */
  game: GameType
  sub: SubScreen | null
  /** The screen that was just closed, so the menu can go back to its row. */
  from: SubScreen | null
  /** Shown where the game was started, until the next one. Null when nothing was scored. */
  lastGame: LastGame | null
  /** Menus ignore keys until this time. */
  quietUntil: number
}

export type ScreenEvent =
  | { type: 'start'; game: GameType }
  | { type: 'pause' | 'resume' | 'back' }
  | { type: 'open'; sub: 'arena' | 'high-scores' | 'settings' }
  | { type: 'end'; score: number; madeTheList: boolean; at: number }
  | { type: 'initials-saved'; row: number | null }
  | { type: 'close-tool' }

/** How long the menu ignores keys that were meant for the game. */
export const QUIET_MS = 500

export function screenAt(phase: Phase, game: GameType = 'play'): ScreenState {
  return { phase, game, sub: null, from: null, lastGame: null, quietUntil: 0 }
}

/** The screen that starts a game: the main menu, or a screen of its own. */
function startScreen(game: GameType): 'arena' | null {
  return game === 'arena' ? 'arena' : null
}

/**
 * The screen after an event. An event that makes no sense now, such as a pause
 * on the title screen, gives back the same object.
 */
export function nextScreen(
  state: ScreenState,
  event: ScreenEvent
): ScreenState {
  const { phase, game, sub } = state
  const atMainMenu = sub === null && !isFlying(state)

  switch (event.type) {
    case 'start':
      return phase === 'title' && sub === startScreen(event.game)
        ? screenAt('playing', event.game)
        : state
    case 'pause':
      return phase === 'playing' ? screenAt('paused', game) : state
    case 'resume':
      return atMainMenu && phase === 'paused'
        ? screenAt('playing', game)
        : state
    case 'end': {
      if (phase !== 'playing' && !(atMainMenu && phase === 'paused')) {
        return state
      }
      return {
        ...screenAt('title', game),
        sub: event.madeTheList ? 'initials' : startScreen(game),
        lastGame: event.score > 0 ? { score: event.score, row: null } : null,
        // In a pause nobody is flying, so no key can be meant for the game.
        quietUntil: phase === 'playing' ? event.at + QUIET_MS : 0,
      }
    }
    case 'initials-saved':
      return sub === 'initials' && state.lastGame !== null
        ? {
            ...state,
            sub: startScreen(game),
            lastGame: { ...state.lastGame, row: event.row },
          }
        : state
    case 'open':
      if (!atMainMenu || (event.sub === 'arena' && phase === 'paused')) {
        return state
      }
      return { ...state, sub: event.sub }
    case 'back':
      return sub === null || sub === 'initials'
        ? state
        : { ...state, sub: null, from: sub }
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

/** Whether the player is in the arena: before a game there, in one, in its pause and after it. */
export function isInArena({ phase, game, sub }: ScreenState): boolean {
  if (sub === 'arena') return true
  return game === 'arena' && (phase !== 'title' || sub === 'initials')
}

/** Whether the keys fly the ship. Otherwise a menu is open and gets them. */
export function isFlying({ phase }: ScreenState): boolean {
  return phase === 'playing' || phase === 'tool'
}
