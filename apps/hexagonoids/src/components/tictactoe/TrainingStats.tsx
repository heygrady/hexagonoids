import { useGame } from './hooks/useGame.js'
import { useStore } from './hooks/useStore.js'
import { SettingsPanel } from './SettingsPanel.js'
import type { GenerationSnapshot } from './stores/game/GameState.js'

/** How well an opponent plays, in words. */
const describe = (snapshot: GenerationSnapshot | undefined): string => {
  if (snapshot == null) return 'Knows nothing yet'
  const { lossToRandom } = snapshot
  if (lossToRandom === 0) return 'Cannot be beaten'
  const percent = 100 * lossToRandom
  return `Loses ${percent < 0.1 ? 'under 0.1' : percent.toFixed(1)}% to random moves`
}

export function TrainingStats() {
  const [$game] = useGame()
  const game = useStore($game)

  const isTraining = () => game().evolutionPromise != null
  const next = () => game().pending ?? game().committed

  return (
    <div class="relative">
      <div class="absolute top-2 right-2 z-10">
        <SettingsPanel />
      </div>
      <div class="stats grid-cols-2 shadow w-full bg-base-200">
        {/* Opponent Status */}
        <div class="stat">
          <div class="stat-title">Opponent</div>
          <div class="stat-value text-secondary">
            Gen {game().opponent?.generation ?? 0}
          </div>
          <div class="stat-desc">
            Rating: {(game().opponent?.glickoData.rating ?? 0).toFixed(0)}
          </div>
          <div class="stat-desc whitespace-normal">
            {describe(game().opponent)}
          </div>
        </div>

        {/* Training Status */}
        <div class="stat">
          <div class="stat-title">
            {isTraining() ? 'Training' : 'Next Opponent'}
            {isTraining() && (
              <span class="loading loading-dots loading-xs ml-2" />
            )}
          </div>
          <div class="stat-value text-accent">
            {isTraining()
              ? (game().trainingGeneration ?? next()?.trainedTo ?? 0)
              : `${next()?.generation ?? 0} / ${next()?.trainedTo ?? 0}`}
          </div>
          <div class="stat-desc">
            Rating: {(next()?.glickoData.rating ?? 0).toFixed(0)}
          </div>
          <div class="stat-desc whitespace-normal">{describe(next())}</div>
        </div>
      </div>
    </div>
  )
}
