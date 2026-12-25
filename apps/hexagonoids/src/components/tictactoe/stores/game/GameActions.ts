import type { OmitFirstArg } from '../../../../types/nanostores.js'

import {
  disableAutoPlay,
  enableAutoPlay,
  end,
  move,
  restart,
  start,
  update,
} from './actions/index.js'
import type { GameStore } from './GameStore.js'

export interface GameActions {
  move: OmitFirstArg<typeof move>
  update: OmitFirstArg<typeof update>
  start: OmitFirstArg<typeof start>
  end: OmitFirstArg<typeof end>
  restart: OmitFirstArg<typeof restart>
  enableAutoPlay: OmitFirstArg<typeof enableAutoPlay>
  disableAutoPlay: OmitFirstArg<typeof disableAutoPlay>
}

export const bindGameActions = ($game: GameStore): GameActions => ({
  move: move.bind(null, $game),
  update: update.bind(null, $game),
  start: start.bind(null, $game),
  end: end.bind(null, $game),
  restart: restart.bind(null, $game),
  enableAutoPlay: enableAutoPlay.bind(null, $game),
  disableAutoPlay: disableAutoPlay.bind(null, $game),
})
