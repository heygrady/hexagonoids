import { EvolutionStatus } from '../GameState.js'
import type { GameStore } from '../GameStore.js'

import { bindGameSetters } from './shared.js'
import { stopBackgroundEvolution } from './training.js'

export const end = async ($game: GameStore) => {
  bindGameSetters($game).setEvolutionStatus(EvolutionStatus.Ended)
  await stopBackgroundEvolution($game)
}
