/**
 * All of the hud, in the scene: the player's score and lives, the board of the arena, and how far the pilots are. So the
 * lights give it their colours. While the result of a game is open, all of it is away.
 */

import type { GameState } from '@heygrady/hexagonoids-engine'

import { DEFAULT_PLAYER_ID } from '../constants'
import type { ColoredInstances } from '../render/instances'
import { createBoard } from './board'
import { drawCorner } from './corner'
import { hudAt } from './hud'
import { createPen } from './lines'
import type { WorldMap } from './map'
import { after, GLIDE_MS } from './motion'
import { drawScore } from './score'
import type { View } from './view'

/** What the state of the game does not say. The page writes it down here. */
export interface HudNotes {
  /** One line below the result of a round, such as what the pilots have learned in it. */
  news: string | undefined
  /** The player is on a campaign, against all pilots of a world together. */
  isCampaign: boolean
  /** How far the pilots are, for the corner. */
  corner: readonly string[]
  /** Whether things glide to their places and fade. Not for people who want less motion. */
  glides: boolean
  /** The menu of a pause lies over the result of a round, so that folds up for so long. */
  isCovered: boolean
  /** The result of the game is open, so all of the hud goes away. */
  isAway: boolean
  /** The title/menu screen is open, so the background arena runs without a scoreboard. */
  isTitle?: boolean
}

export interface HudDrawing {
  readonly notes: HudNotes
  /** Forget everything but the notes, for another game. */
  clear(): void
  /** Draw it, so many milliseconds after the last picture. */
  fill(
    list: ColoredInstances,
    state: GameState,
    view: View,
    milliseconds: number,
    /** The hud goes away on the way to the map. */
    map: Pick<WorldMap, 'camera' | 'things'>
  ): void
}

export function createHudDrawing(): HudDrawing {
  const board = createBoard()
  const notes: HudNotes = {
    news: undefined,
    isCampaign: false,
    corner: [],
    glides: true,
    isCovered: false,
    isAway: false,
  }
  /** How long it has been going away. */
  let awayFor = 0

  return {
    notes,
    clear() {
      board.clear()
      awayFor = 0
    },
    fill(list, state, view, milliseconds, map) {
      if (notes.isTitle) return
      const { corner, glides, isAway } = notes
      awayFor = isAway ? awayFor + milliseconds : 0
      const gone = glides ? after(awayFor, GLIDE_MS) : 1
      const strength = (isAway ? 1 - gone : 1) * map.things
      if (strength === 0) return
      const { height } = view
      const hud = hudAt(map.camera())
      const pen = createPen(list, hud, height, strength)

      const { mode, players } = state
      const player = players.get(DEFAULT_PLAYER_ID)
      // The overseer plays for no points, and has endless lives.
      if (player?.startedAt != null && mode !== 'overseer') {
        drawScore(pen, player, state.meteredFire)
      }
      if (mode === 'arena' || mode === 'overseer') {
        board.fill(pen, state, { ...notes, height, milliseconds })
      }
      drawCorner(pen, corner, height)
    },
  }
}
