import {
  type Component,
  createEffect,
  createMemo,
  createSignal,
  For,
  onSettled,
} from 'solid-js'

import { useGameScreen } from './GameScreenProvider'
import { InitialPicker } from './InitialPicker'
import {
  AGAIN_PLACE,
  type AfterInitials,
  BACK_PLACE,
  INITIALS_LENGTH,
  moveTo,
  pressInitialsKey,
  startEntry,
  stepLetter,
} from './initials'
import { MenuRow } from './MenuRow'
import type { MenuKey } from './routeKey'

export interface InitialsRowsProps {
  /** Gives the menu the function that takes its keys while these rows are there. */
  onKeys: (handle: (key: MenuKey) => void) => void
}

const PLACES = Array.from({ length: INITIALS_LENGTH }, (_, place) => place)

/** For a score that made the list: the initials, and two rows to go on. Both rows save it. */
export const InitialsRows: Component<InitialsRowsProps> = (props) => {
  const { screen, send, highScores, scoreList, worldOfGame } = useGameScreen()
  const start = startEntry(highScores.lastInitials())
  const [entry, setEntry] = createSignal(start)
  let rows: HTMLElement | undefined

  const save = (next: AfterInitials) => {
    const { game, lastGame } = screen()
    const row = highScores.add(scoreList(), {
      initials: entry().letters,
      score: lastGame?.score ?? 0,
      ...(game === 'arena' && { world: worldOfGame(game) }),
    })
    send({ type: 'initials-saved', row, next })
  }

  const pressKey = (key: MenuKey) => {
    const next = pressInitialsKey(entry(), key)
    if (typeof next === 'string') save(next)
    else setEntry(next)
  }
  onSettled(() => props.onKeys(pressKey))

  // The focus follows the letter being changed.
  const place = createMemo(() => entry().place)
  createEffect(
    () => place(),
    (current) => {
      rows
        ?.querySelectorAll<HTMLElement>('[role="spinbutton"], .game-menu-row')
        [current]?.focus({ preventScroll: true })
    }
  )

  return (
    <div
      class="game-menu-rows"
      ref={(element) => {
        rows = element
      }}
    >
      <fieldset class="game-menu-initials" aria-label="Your initials">
        <For each={PLACES}>
          {(place) => (
            <InitialPicker
              name={`Initial ${place + 1}`}
              focusFirst={place === start.place}
              letter={entry().letters.charAt(place)}
              onFocus={() => setEntry(moveTo(entry(), place))}
              onStep={(by) => setEntry(stepLetter(moveTo(entry(), place), by))}
            />
          )}
        </For>
      </fieldset>
      <MenuRow
        label="Play again"
        focusFirst={start.place === AGAIN_PLACE}
        onFocus={() => setEntry(moveTo(entry(), AGAIN_PLACE))}
        onChoose={() => save('again')}
      />
      <MenuRow
        label="Back"
        onFocus={() => setEntry(moveTo(entry(), BACK_PLACE))}
        onChoose={() => save('back')}
      />
    </div>
  )
}
