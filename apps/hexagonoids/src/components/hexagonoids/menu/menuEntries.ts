import type { AppMode } from '../types'
import type { ScreenEvent } from './screenState'

export interface MainMenuEntry {
  label: string
  event: ScreenEvent
}

const NEW_GAME: ScreenEvent = { type: 'start' }

/** The main menu, from top to bottom. A new game mode is one more entry. */
export function mainMenuEntries(paused: boolean): readonly MainMenuEntry[] {
  return [
    ...(paused
      ? [
          { label: 'Resume', event: { type: 'resume' } as const },
          { label: 'New game', event: NEW_GAME },
        ]
      : [{ label: 'Play', event: NEW_GAME }]),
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
