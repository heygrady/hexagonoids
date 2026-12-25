import type { Component } from 'solid-js'

import { ShipMarker } from './ShipMarker'
import { VectorText } from './VectorText'

export interface MenuRowProps {
  label: string
  onChoose: () => void
  /** Gets the focus when the screen opens, instead of the first row. */
  focusFirst?: boolean
  onFocus?: () => void
}

/** Pointing at a row focuses it, so there is only ever one lit row. */
const focusThis = (event: { currentTarget: HTMLElement }) => {
  event.currentTarget.focus({ preventScroll: true })
}

export const MenuRow: Component<MenuRowProps> = (props) => (
  <button
    type="button"
    class="game-menu-row"
    data-focus-first={props.focusFirst === true ? '' : undefined}
    onClick={() => props.onChoose()}
    onFocus={() => props.onFocus?.()}
    onPointerMove={focusThis}
  >
    <ShipMarker />
    <VectorText text={props.label} />
  </button>
)

export interface MenuSwitchProps {
  label: string
  on: boolean
  onChange: (on: boolean) => void
}

/** A row that turns something on or off. */
export const MenuSwitch: Component<MenuSwitchProps> = (props) => (
  <button
    type="button"
    role="switch"
    class="game-menu-row"
    aria-label={props.label}
    aria-checked={props.on ? 'true' : 'false'}
    onClick={() => props.onChange(!props.on)}
    onPointerMove={focusThis}
  >
    <ShipMarker />
    <VectorText text={`${props.label} ${props.on ? 'on' : 'off'}`} />
  </button>
)
