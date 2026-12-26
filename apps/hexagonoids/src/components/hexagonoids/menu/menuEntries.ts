import type { AppMode } from '../types'
import type { GameType, ScreenEvent } from './screenState'

export interface MainMenuEntry {
  label: string
  /** `end-game` ends a paused game, and its score counts if it has one. */
  event: ScreenEvent | { type: 'end-game' }
}

/**
 * The main menu, from top to bottom. A new game mode is one more entry. It starts at once, like Play, or opens
 * a screen if there is something to choose, like Arena.
 *
 * `paused` is the game that is paused, if there is one. The overseer's world does not end, so there one leaves it.
 */
export function mainMenuEntries(
  paused: GameType | undefined
): readonly MainMenuEntry[] {
  return [
    ...(paused
      ? [
          { label: 'Resume', event: { type: 'resume' } as const },
          {
            label: paused === 'overseer' ? 'Leave' : 'End game',
            event: { type: 'end-game' } as const,
          },
        ]
      : [
          { label: 'Play', event: { type: 'start', game: 'play' } as const },
          { label: 'Arena', event: { type: 'open', sub: 'arena' } as const },
          {
            label: 'Overseer',
            event: { type: 'open', sub: 'overseer' } as const,
          },
        ]),
    { label: 'High scores', event: { type: 'open', sub: 'high-scores' } },
    { label: 'Settings', event: { type: 'open', sub: 'settings' } },
  ]
}

export interface DeveloperTool {
  label: string
  mode: Exclude<AppMode, 'play'>
}

/** Listed in development builds only. The pages also open by their address. */
export const DEVELOPER_TOOLS: readonly DeveloperTool[] = [
  { label: 'Observe', mode: 'observe' },
  { label: 'Spawn debug', mode: 'spawn-debug' },
]
