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

export interface MenuNumberProps {
  label: string
  value: number
  lowest: number
  highest: number
  onChange: (value: number) => void
}

/** A row with a number. After the highest comes the lowest again, so one key can reach them all. */
export const MenuNumber: Component<MenuNumberProps> = (props) => {
  const step = (by: 1 | -1) => {
    const count = props.highest - props.lowest + 1
    const place = (props.value - props.lowest + by + count) % count
    props.onChange(props.lowest + place)
  }

  return (
    // The menu takes the keys for all rows, in one place: see `routeKey.ts`.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an input cannot show a drawn number
      role="spinbutton"
      tabindex={0}
      class="game-menu-row"
      aria-label={props.label}
      aria-valuemin={props.lowest}
      aria-valuemax={props.highest}
      aria-valuenow={props.value}
      onClick={() => step(1)}
      onPointerMove={focusThis}
    >
      <ShipMarker />
      <VectorText text={props.label} />
      <span class="game-menu-number">
        <Arrow
          side="left"
          name={`Fewer ${props.label}`}
          onPress={() => step(-1)}
        />
        <VectorText text={String(props.value)} />
        <Arrow
          side="right"
          name={`More ${props.label}`}
          onPress={() => step(1)}
        />
      </span>
    </div>
  )
}

interface ArrowProps {
  side: 'left' | 'right'
  name: string
  onPress: () => void
}

/** For a mouse or a finger. The arrow keys press it too. */
const Arrow: Component<ArrowProps> = (props) => (
  <button
    type="button"
    tabindex={-1}
    data-arrow={props.side}
    aria-label={props.name}
    onClick={(event) => {
      event.stopPropagation()
      props.onPress()
    }}
  >
    <svg aria-hidden="true" viewBox="0 0 12 20">
      <path
        d={props.side === 'left' ? 'M10 2L2 10L10 18' : 'M2 2L10 10L2 18'}
      />
    </svg>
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
