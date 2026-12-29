import './scoreboard.css'

import { ARENA_ROUNDS, pointsOf, WORLDS } from '@heygrady/hexagonoids-engine'
import { Portal } from '@solidjs/web'
import {
  type Component,
  createEffect,
  createMemo,
  createSignal,
  For,
  Show,
} from 'solid-js'

import { pointsOfRound } from '../campaign/roundPoints'
import { useCanvasContainer } from '../canvas/GameCanvas'
import { DEFAULT_PLAYER_ID } from '../constants'
import { useEngine } from '../engine/EngineProvider'
import { onPicture, useFrame } from '../engine/FrameProvider'
import { useGameScreen } from '../menu/GameScreenProvider'
import { useSettings } from '../menu/SettingsProvider'
import { VectorText } from '../menu/VectorText'
import { useProgress } from '../training/useArenaPilots'
import { describeTotal } from './aloneNews'
import { roundNews, watchNews } from './pilotNews'
import { countdownOf, roundStage } from './roundFlow'
import { areSameLines, type ScoreLine, scoreLines } from './scoreLines'

/** A round has a name, and so has the world of an envoy. Another opponent is only one line in a list of them. */
const wordsOf = ({ from, isMain, mark, score }: ScoreLine, isWatch: boolean) =>
  ['words' in mark ? mark.words : isMain && !isWatch ? 'You' : from, score]
    .filter((part) => part !== undefined)
    .join(' ')

const versusWords = (
  round: number,
  world: string,
  { mine, theirs, isWon }: ReturnType<typeof pointsOfRound>
) => `Round ${round} ${isWon ? 'won' : 'lost'}: you ${mine}, ${world} ${theirs}`

/**
 * What the page adds to the board of the arena, which `frame/board.ts` draws: one line of news about the round, the countdown to
 * the next one, and all of the board in words, for screen readers.
 *
 * It looks at the game in every picture, and the page changes only when a line does.
 */
export const Scoreboard: Component = () => {
  const container = useCanvasContainer()
  const engine = useEngine()
  const frame = useFrame()
  const { screen, paused, highScores, outcome } = useGameScreen()
  const { settings } = useSettings()

  let shown: readonly ScoreLine[] = []
  const [lines, setLines] = createSignal(shown)
  const [isResult, setIsResult] = createSignal(false)
  const [round, setRound] = createSignal(1)
  const [count, setCount] = createSignal<number | null>(null)

  frame.hud.glides = !matchMedia('(prefers-reduced-motion: reduce)').matches
  /**
   * What the pilots have learned in the round. In a campaign the last board says who won. A player who is alone has a total to beat
   * instead.
   */
  const news = createMemo(() => {
    if (screen().game === 'campaign') return outcome() ?? roundNews()
    if (settings().opponents > 0) return roundNews()
    if (!isResult()) return undefined
    const total = pointsOf(engine.state, DEFAULT_PLAYER_ID)
    return describeTotal(total, round(), highScores.list('alone')[0]?.score)
  })
  createEffect(news, (text) => {
    frame.hud.news = text
  })
  const isCampaign = createMemo(() => screen().game === 'campaign')
  createEffect(isCampaign, (isIt) => {
    frame.hud.isCampaign = isIt
  })
  const lookForNews = watchNews(useProgress())

  onPicture(() => {
    const { state } = engine
    const isWatch = state.mode === 'overseer'
    const isOpen = !isWatch && roundStage(state) === 'board'
    const isRanked = isWatch || (isOpen && !isCampaign())
    const now =
      state.mode === 'arena' || isWatch ? scoreLines(state, isRanked) : []
    if (!areSameLines(shown, now)) {
      shown = now
      setLines(now)
    }
    setIsResult(isOpen)
    setRound(state.rounds.length)
    setCount(countdownOf(state))

    lookForNews(state)
  })

  // The board folds up in a pause, and all of it is gone behind the result of the game.
  const isOpen = () => isResult() && screen().phase === 'playing'
  const isThere = () => screen().phase !== 'over' && screen().phase !== 'title'
  const isAlone = () => screen().game === 'arena' && settings().opponents === 0
  const listName = () => {
    if (isAlone()) return 'Your rounds'
    return isOpen() ? `Points of round ${round()}` : 'Opponents'
  }

  return (
    <Portal mount={container}>
      <Show when={isThere()}>
        <Show when={lines().length > 0}>
          <div class="sr-only">
            <Show when={isOpen()}>
              <h3>{`Round ${round()} of ${ARENA_ROUNDS}`}</h3>
            </Show>
            <ul aria-label={listName()}>
              <For
                each={lines().toSorted((a, b) => a.place - b.place)}
                keyed={false}
              >
                {(line) => (
                  <li>{wordsOf(line(), engine.state.mode === 'overseer')}</li>
                )}
              </For>
            </ul>
            <Show when={isOpen() && isCampaign()}>
              <ul aria-label="Rounds">
                <For each={engine.state.rounds.slice(0, round())}>
                  {(each, i) => (
                    <li>
                      {versusWords(
                        i() + 1,
                        WORLDS[engine.state.world.id].name,
                        pointsOfRound(each)
                      )}
                    </li>
                  )}
                </For>
              </ul>
            </Show>
            <Show when={isOpen()}>
              <p>{news()}</p>
            </Show>
          </div>
        </Show>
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
