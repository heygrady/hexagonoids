import './scoreboard.css'

import { ARENA_ROUNDS } from '@heygrady/hexagonoids-engine'
import { Portal } from '@solidjs/web'
import { type Component, createSignal, For, Show } from 'solid-js'

import { useCanvasContainer } from '../canvas/GameCanvas'
import { useEngine } from '../engine/EngineProvider'
import { onPicture, useFrame } from '../engine/FrameProvider'
import { useGameScreen } from '../menu/GameScreenProvider'
import { useSettings } from '../menu/SettingsProvider'
import { VectorText } from '../menu/VectorText'
import type { Progress } from '../training/fleet'
import { describeGrowth } from '../training/progressWords'
import { arenaProgress } from '../training/useArenaPilots'
import { countdownOf, roundStage } from './roundFlow'
import { areSameLines, type ScoreLine, scoreLines } from './scoreLines'

/**
 * What the page adds to the board of the arena, which `frame/board.ts` draws: what the pilots have learned in a round, the
 * countdown to the next one, and all of the board in words, for screen readers.
 *
 * It looks at the game in every picture, and the page changes only when a line does.
 */
export const Scoreboard: Component = () => {
  const container = useCanvasContainer()
  const engine = useEngine()
  const frame = useFrame()
  const { screen, paused } = useGameScreen()
  const { settings } = useSettings()

  let shown: readonly ScoreLine[] = []
  const [lines, setLines] = createSignal(shown)
  const [isResult, setIsResult] = createSignal(false)
  const [round, setRound] = createSignal(1)
  const [count, setCount] = createSignal<number | null>(null)
  const [news, setNews] = createSignal<string>()

  frame.board.glides = !matchMedia('(prefers-reduced-motion: reduce)').matches

  let startedAt: number | null = null
  let endedAt: number | null = null
  /** How far the pilots were at the end of the last round, or at the start of the game. */
  let before: Progress | undefined

  onPicture(() => {
    const { state } = engine
    const isOpen = roundStage(state) === 'board'
    // The overseer watches over too many for a list.
    const now = state.mode === 'arena' ? scoreLines(state, isOpen) : []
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
      frame.board.news = describeGrowth(before, progress)
      setNews(frame.board.news)
      before = progress
    }
  })

  // The board folds up in a pause.
  const isOpen = () => isResult() && screen().phase !== 'paused'

  return (
    <Portal mount={container}>
      <Show when={lines().length > 0}>
        <div class="sr-only">
          <Show when={isOpen()}>
            <h3>{`Round ${round()} of ${ARENA_ROUNDS}`}</h3>
          </Show>
          <ul
            aria-label={isOpen() ? `Points of round ${round()}` : 'Opponents'}
          >
            <For
              each={lines().toSorted((a, b) => a.place - b.place)}
              keyed={false}
            >
              {(line) => <li>{line().score}</li>}
            </For>
          </ul>
          <Show when={isOpen()}>
            <p>{news()}</p>
          </Show>
        </div>
        <Show when={!paused() && count()} keyed>
          {(seconds) => (
            <div class="round-countdown">
              <div>
                <VectorText text={`Round ${round() + 1}`} />
                <VectorText text={String(seconds)} />
              </div>
            </div>
          )}
        </Show>
      </Show>
    </Portal>
  )
}
