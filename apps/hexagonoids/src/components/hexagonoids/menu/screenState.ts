import type { AfterInitials } from './initials'

/**
 * What the player is doing. In `over` the last ship is lost, and the world goes on behind the result. `tool` is observe mode or
 * spawn debug.
 */
export type Phase = 'title' | 'playing' | 'paused' | 'over' | 'tool'

/** The games that a player can start. Each has a screen of its own, from which it starts. */
export type GameType = 'arena' | 'campaign' | 'overseer'

/** A screen on top of the main menu. It always leads back there. `initials` is the result of a game that made the list. */
export type SubScreen =
  | GameType
  | 'high-scores'
  | 'settings'
  | 'population'
  | 'initials'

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
  /** The menu ignores Escape until this time, */
  quietUntil: number
  /** and all other keys, clicks and taps until this one. */
  lockedUntil: number
}

export type ScreenEvent =
  | { type: 'start'; game: GameType }
  | { type: 'pause' | 'resume' | 'back' }
  | { type: 'open'; sub: Exclude<SubScreen, 'initials'> }
  /** `row` is the one that the score gets on the high-score list, or null. */
  | {
      type: 'end'
      /** The player has lost the last ship, or has won the last world. Otherwise the game was ended in a pause. */
      isOver: boolean
      score: number
      row: number | null
      at: number
      /** When nobody presses keys any more that were meant for the ship. */
      unlockAt: number
    }
  | { type: 'initials-saved'; row: number | null; next: AfterInitials }
  | { type: 'close-tool' }

/** How long a new menu ignores an Escape that was meant for the game. */
export const QUIET_MS = 500

export function screenAt(phase: Phase, game: GameType = 'arena'): ScreenState {
  return {
    phase,
    game,
    sub: null,
    from: null,
    lastGame: null,
    quietUntil: 0,
    lockedUntil: 0,
  }
}

export const isStartScreen = (sub: SubScreen | null): sub is GameType =>
  sub === 'arena' || sub === 'campaign' || sub === 'overseer'

/** Whether a game can start from here: from its own screen, or from its result. */
function canStart({ phase, game, sub }: ScreenState, next: GameType): boolean {
  if (phase === 'over') return sub === null && next === game
  return phase === 'title' && sub === next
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
  const atMainMenu = sub === null && (phase === 'title' || phase === 'paused')

  switch (event.type) {
    case 'start':
      return canStart(state, event.game)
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
      // There is no result to look at. The world or the campaign waits, and any other game is one step away.
      if (game === 'overseer' || (game === 'campaign' && !event.isOver)) {
        return { ...screenAt('title', game), from: game }
      }
      // A game that was ended in a pause has no result to look at, unless it made the list.
      const { isOver } = event
      const plain = isOver ? null : game
      return {
        ...screenAt(isOver ? 'over' : 'title', game),
        sub: event.row === null ? plain : 'initials',
        lastGame:
          event.score > 0 ? { score: event.score, row: event.row } : null,
        // In a pause nobody is flying, so no key can be meant for the game.
        quietUntil: phase === 'playing' ? event.at + QUIET_MS : 0,
        lockedUntil: phase === 'playing' ? event.unlockAt : 0,
      }
    }
    case 'initials-saved':
      if (sub !== 'initials' || state.lastGame === null) return state
      if (event.next === 'again') return screenAt('playing', game)
      return {
        ...state,
        phase: 'title',
        sub: game,
        lastGame: { ...state.lastGame, row: event.row },
      }
    case 'open':
      if (
        event.sub === 'population' &&
        sub === 'settings' &&
        (phase === 'title' || phase === 'paused')
      ) {
        return { ...state, sub: 'population' }
      }
      if (!atMainMenu) return state
      // Its games start from these two, so they wait until the paused one is over.
      if (phase === 'paused' && isStartScreen(event.sub)) return state
      return { ...state, sub: event.sub }
    case 'back':
      if (sub === 'initials') return state
      if (sub === 'population') {
        return { ...state, sub: 'settings', from: 'population' }
      }
      if (phase === 'over') {
        return { ...state, phase: 'title', sub: game }
      }
      return sub === null ? state : { ...state, sub: null, from: sub }
    case 'close-tool':
      return phase === 'tool' ? screenAt('title') : state
  }
}

/**
 * One step back, which is what Escape does. Null when there is nowhere to go.
 * The initials have none here, because leaving them would lose the score.
 */
export function stepBack({ phase, sub }: ScreenState): ScreenEvent | null {
  if (sub === 'initials') return null
  if (sub !== null) return { type: 'back' }
  switch (phase) {
    case 'playing':
      return { type: 'pause' }
    case 'paused':
      return { type: 'resume' }
    case 'over':
      return { type: 'back' }
    case 'tool':
      return { type: 'close-tool' }
    case 'title':
      return null
  }
}

/** The game with other pilots that the player is in: before it starts, in it, in its pause and after it. */
export function gameWithPilots({
  phase,
  game,
  sub,
}: ScreenState): GameType | null {
  if (isStartScreen(sub)) return sub
  if (phase === 'tool' || (phase === 'title' && sub !== 'initials')) return null
  return game
}

/** Whether the keys fly the ship. Otherwise a menu is open and gets them. */
export function isFlying({ phase }: ScreenState): boolean {
  return phase === 'playing' || phase === 'tool'
}
