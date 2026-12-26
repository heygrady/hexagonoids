import './scoreboard.css'

import { ARENA_ROUNDS } from '@heygrady/hexagonoids-engine'
import { Portal } from '@solidjs/web'
import { type Component, createSignal, For, Show } from 'solid-js'

import { useCanvasContainer } from '../canvas/GameCanvas'
import { useEngine } from '../engine/EngineProvider'
import { onPicture } from '../engine/FrameProvider'
import { useGameScreen } from '../menu/GameScreenProvider'
import { useSettings } from '../menu/SettingsProvider'
import { VectorText } from '../menu/VectorText'
import { ShipOutline } from '../ship/ShipOutline'
import type { Progress } from '../training/fleet'
import { describeGrowth } from '../training/progressWords'
import { arenaProgress } from '../training/useArenaPilots'
import { countdownOf, roundStage } from './roundFlow'
import { areSameLines, type ScoreLine, scoreLines } from './scoreLines'

/**
 * The points of the opponents in the arena, below those of the player. After a round it opens up into the result of all, and
 * then it folds up again. Then it counts down to the next round.
 *
 * It is a part of the page and not of the picture, so it is sharp at any size. It looks at the game in every picture, and the
 * page changes only when a line does.
 */
export const Scoreboard: Component = () => {
  const container = useCanvasContainer()
  const engine = useEngine()
  const { screen, paused } = useGameScreen()
  const { settings } = useSettings()

  let shown: readonly ScoreLine[] = []
  const [lines, setLines] = createSignal(shown)
  const [isResult, setIsResult] = createSignal(false)
  const [round, setRound] = createSignal(1)
  const [count, setCount] = createSignal<number | null>(null)
  const [growth, setGrowth] = createSignal<string>()

  let startedAt: number | null = null
  let endedAt: number | null = null
  /** How far the pilots were at the end of the last round, or at the start of the game. */
  let before: Progress | undefined

  onPicture(() => {
    const { state } = engine
    const isOpen = roundStage(state) === 'board'
    // The overseer watches over too many for a list.
    const now = state.mode === 'overseer' ? [] : scoreLines(state, isOpen)
    if (!areSameLines(shown, now)) {
      shown = now
      setLines(now)
    }
    setIsResult(isOpen)
    setRound(state.rounds.length)
    setCount(countdownOf(state))

    const progress = arenaProgress(settings().opponents)
    if (state.startedAt !== startedAt) {
      startedAt = state.startedAt
      before = progress
    }
    if (state.endedAt !== endedAt) {
      endedAt = state.endedAt
      if (endedAt === null) return
      setGrowth(describeGrowth(before, progress))
      before = progress
    }
  })

  // The menu of a pause lies over it.
  const isOpen = () => isResult() && screen().phase !== 'paused'

  return (
    <Portal mount={container}>
      <Show when={lines().length > 0}>
        <div
          class={['scoreboard', { 'scoreboard-open': isOpen() }]}
          style={{ '--lines': lines().length }}
        >
          <Show when={isOpen()}>
            <h3>
              <VectorText text={`Round ${round()} of ${ARENA_ROUNDS}`} />
            </h3>
          </Show>
          <ul
            aria-label={isOpen() ? `Points of round ${round()}` : 'Opponents'}
          >
            <For each={lines()} keyed={false}>
              {(line) => (
                <li
                  class={{
                    'scoreboard-away': line().isAway,
                    'scoreboard-player': line().look === 'player',
                  }}
                  style={{ '--place': line().place }}
                >
                  <ShipOutline look={line().look} />
                  <VectorText text={String(line().score)} tabular />
                </li>
              )}
            </For>
            <Show when={isOpen() && growth()}>
              {(text) => (
                <li class="scoreboard-growth">
                  <VectorText text={text()} />
                </li>
              )}
            </Show>
          </ul>
          <Show when={!paused() && count()} keyed>
            {(seconds) => (
              <div class="scoreboard-countdown">
                <VectorText text={`Round ${round() + 1}`} />
                <VectorText text={String(seconds)} />
              </div>
            )}
          </Show>
        </div>
      </Show>
    </Portal>
  )
}
