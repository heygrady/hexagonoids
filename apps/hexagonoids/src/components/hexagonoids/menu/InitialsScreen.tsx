import { type Component, createEffect, createSignal, For } from 'solid-js'

import { useGameScreen } from './GameScreenProvider'
import { InitialPicker } from './InitialPicker'
import {
  INITIALS_LENGTH,
  moveTo,
  pressInitialsKey,
  SAVE_PLACE,
  startEntry,
  stepLetter,
} from './initials'
import { MenuRow } from './MenuRow'
import { MenuScreen } from './MenuScreen'
import type { MenuKey } from './routeKey'
import { VectorText } from './VectorText'

export interface InitialsScreenProps {
  /** Gives the menu the function that takes its keys on this screen. */
  onKeys: (handle: (key: MenuKey) => void) => void
}

const PLACES = Array.from({ length: INITIALS_LENGTH }, (_, place) => place)

export const InitialsScreen: Component<InitialsScreenProps> = (props) => {
  const { screen, send, highScores } = useGameScreen()
  const score = screen().lastGame?.score ?? 0
  const start = startEntry(highScores.lastInitials())
  const [entry, setEntry] = createSignal(start)
  const [rows, setRows] = createSignal<HTMLElement>()

  const save = () => {
    const row = highScores.add(entry().letters, score)
    send({ type: 'initials-saved', row })
  }

  props.onKeys((key) => {
    const next = pressInitialsKey(entry(), key)
    if (next === 'save') save()
    else setEntry(next)
  })

  // The focus follows the letter being changed.
  createEffect(() => {
    const { place } = entry()
    rows()
      ?.querySelectorAll<HTMLElement>('[role="spinbutton"], .game-menu-row')
      [place]?.focus({ preventScroll: true })
  })

  return (
    <MenuScreen title="New high score">
      <p class="game-menu-score">
        <VectorText text={`Score ${score}`} />
      </p>
      <div class="game-menu-rows" ref={setRows}>
        <fieldset class="game-menu-initials" aria-label="Your initials">
          <For each={PLACES}>
            {(place) => (
              <InitialPicker
                name={`Initial ${place + 1}`}
                focusFirst={place === start.place}
                letter={entry().letters.charAt(place)}
                onFocus={() => setEntry(moveTo(entry(), place))}
                onStep={(by) =>
                  setEntry(stepLetter(moveTo(entry(), place), by))
                }
              />
            )}
          </For>
        </fieldset>
        <MenuRow
          label="Save"
          focusFirst={start.place === SAVE_PLACE}
          onFocus={() => setEntry(moveTo(entry(), SAVE_PLACE))}
          onChoose={save}
        />
      </div>
    </MenuScreen>
  )
}
