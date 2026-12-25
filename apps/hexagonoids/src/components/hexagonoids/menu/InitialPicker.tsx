import type { Component } from 'solid-js'

import { VectorText } from './VectorText'

export interface InitialPickerProps {
  name: string
  letter: string
  /** Gets the focus when the screen opens. */
  focusFirst: boolean
  onFocus: () => void
  onStep: (by: 1 | -1) => void
}

/** One letter, with arrows above and below for a mouse or a finger. */
export const InitialPicker: Component<InitialPickerProps> = (props) => (
  <div class="game-menu-initial">
    <button
      type="button"
      tabindex={-1}
      aria-label={`${props.name}, next letter`}
      onClick={() => props.onStep(1)}
    >
      <svg aria-hidden="true" viewBox="0 0 20 12">
        <path d="M2 10L10 2L18 10" />
      </svg>
    </button>
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an input cannot show a drawn letter
      role="spinbutton"
      tabindex={0}
      data-focus-first={props.focusFirst ? '' : undefined}
      aria-label={props.name}
      aria-valuemin={1}
      aria-valuemax={26}
      aria-valuenow={props.letter.charCodeAt(0) - 64}
      aria-valuetext={props.letter}
      onFocus={() => props.onFocus()}
      onPointerDown={(event) => event.currentTarget.focus()}
      onPointerMove={(event) => event.currentTarget.focus()}
    >
      <VectorText text={props.letter} />
    </div>
    <button
      type="button"
      tabindex={-1}
      aria-label={`${props.name}, previous letter`}
      onClick={() => props.onStep(-1)}
    >
      <svg aria-hidden="true" viewBox="0 0 20 12">
        <path d="M2 2L10 10L18 2" />
      </svg>
    </button>
  </div>
)
