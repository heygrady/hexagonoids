import './observe.css'

import { Portal } from '@solidjs/web'
import { type Component, Match, Show, Switch } from 'solid-js'

import { useCanvasContainer } from '../../solid-babylon/hooks/useCanvasContainer'
import { VectorText } from '../menu/VectorText'
import { useAppMode } from './AppModeProvider'

/** What observe mode is doing right now, as words over the canvas. */
export const ObserveOverlay: Component = () => {
  const container = useCanvasContainer()
  const {
    appMode,
    observeTrainingGeneration,
    observeTrainingElapsedSeconds,
    observeRunningGeneration,
    observeRunningFitness,
    observeSummary,
  } = useAppMode()

  return (
    <Portal mount={container}>
      <Show when={appMode() === 'observe'}>
        <div class="observe">
          <Switch
            fallback={
              <p class="observe-training">
                <VectorText
                  text={`Training Generation ${observeTrainingGeneration()} for ${observeTrainingElapsedSeconds()}s`}
                />
              </p>
            }
          >
            <Match when={observeSummary()}>
              {(summary) => (
                <>
                  <p class="observe-summary">
                    <VectorText
                      text={`Trained ${summary().generations} generations. Best fitness ${summary().bestFitness.toFixed(2)} at generation ${summary().bestGeneration}.`}
                    />
                  </p>
                  <p class="observe-hint">
                    <VectorText text="Press Esc for the main menu" />
                  </p>
                </>
              )}
            </Match>
            <Match when={observeRunningGeneration() !== null}>
              <p class="observe-running">
                <VectorText
                  text={`Generation ${observeRunningGeneration()}, Fitness ${(observeRunningFitness() ?? 0).toFixed(2)}`}
                />
              </p>
            </Match>
          </Switch>
        </div>
      </Show>
    </Portal>
  )
}
