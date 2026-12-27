import './scoreboard.css'

import { ARENA_ROUNDS } from '@heygrady/hexagonoids-engine'
import { Portal } from '@solidjs/web'
import { type Component, createEffect, createSignal, For, Show } from 'solid-js'

import { useCanvasContainer } from '../canvas/GameCanvas'
import { useEngine } from '../engine/EngineProvider'
import { onPicture, useFrame } from '../engine/FrameProvider'
import { useGameScreen } from '../menu/GameScreenProvider'
import { useSettings } from '../menu/SettingsProvider'
import { VectorText } from '../menu/VectorText'
import { arenaProgress } from '../training/useArenaPilots'
import { roundNews, watchNews } from './pilotNews'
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

  frame.hud.glides = !matchMedia('(prefers-reduced-motion: reduce)').matches
  createEffect(roundNews, (news) => {
    frame.hud.news = news
  })
  const lookForNews = watchNews()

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

    lookForNews(state, arenaProgress(settings().opponents))
  })

  // The board folds up in a pause, and all of it is gone behind the result of the game.
  const isOpen = () => isResult() && screen().phase === 'playing'
  const isThere = () => lines().length > 0 && screen().phase !== 'over'

  return (
    <Portal mount={container}>
      <Show when={isThere()}>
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
            <p>{roundNews()}</p>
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
