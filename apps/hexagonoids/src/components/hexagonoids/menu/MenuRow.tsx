import type { Component } from 'solid-js'

import { TEXT_HEIGHT } from '../hud/glyphs'
import { textToPath } from '../hud/textPath'
import { playMenuBack, playMenuSelect, playMenuTick } from '../sound/menuSounds'
import { useSettings } from './SettingsProvider'
import { ShipMarker } from './ShipMarker'
import { VectorText } from './VectorText'

export interface MenuRowProps {
  label: string
  onChoose: () => void
  /** Gets the focus when the screen opens, instead of the first row. */
  focusFirst?: boolean
  onFocus?: () => void
  /** UI click sound variant. Default `'select'`. */
  sound?: 'select' | 'back'
}

/** Pointing at a row focuses it, so there is only ever one lit row. */
const focusThis = (event: { currentTarget: HTMLElement }) => {
  event.currentTarget.focus({ preventScroll: true })
}

export const MenuRow: Component<MenuRowProps> = (props) => {
  const { settings } = useSettings()
  const choose = () => {
    const vol = settings().sound ? settings().soundVolume : 0
    if (props.sound === 'back') playMenuBack(vol)
    else playMenuSelect(vol)
    props.onChoose()
  }
  return (
    <button
      type="button"
      class="game-menu-row"
      data-focus-first={props.focusFirst === true ? '' : undefined}
      onClick={choose}
      onFocus={() => props.onFocus?.()}
      onPointerMove={focusThis}
    >
      <ShipMarker />
      <VectorText text={props.label} />
    </button>
  )
}

/** How wide drawn words are, in heights of a capital letter: see `.vector-text` in the styles. */
const widthOf = (text: string) => (1.333 * textToPath(text).width) / TEXT_HEIGHT

interface StepperProps {
  label: string
  /** What the row shows. */
  text: string
  /** The widest text that it can show. The row keeps room for it, so that the menu does not move. */
  widest: string
  /** The place of that among all that it can show, from `lowest` to `highest`. */
  place: number
  lowest: number
  highest: number
  /** What the arrows do, for a screen reader. */
  left: string
  right: string
  onPlace: (place: number) => void
  /** It has no meaning now. The row stays where it is, dim, and nothing reaches it. */
  isOff?: boolean | undefined
}

/** A row that steps through something. After the last comes the first again, so one key can reach them all. */
const Stepper: Component<StepperProps> = (props) => {
  const { settings } = useSettings()
  const step = (by: 1 | -1) => {
    if (props.isOff === true) return
    playMenuTick(settings().sound ? settings().soundVolume : 0)
    const count = props.highest - props.lowest + 1
    const place = (props.place - props.lowest + by + count) % count
    props.onPlace(props.lowest + place)
  }

  return (
    // The menu takes the keys for all rows, in one place: see `routeKey.ts`.
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events
    <div
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an input cannot show drawn text
      role="spinbutton"
      tabindex={props.isOff === true ? undefined : 0}
      class="game-menu-row"
      aria-disabled={props.isOff === true ? 'true' : undefined}
      aria-label={props.label}
      aria-valuemin={props.lowest}
      aria-valuemax={props.highest}
      aria-valuenow={props.place}
      aria-valuetext={props.text}
      onClick={() => step(1)}
      onPointerMove={focusThis}
    >
      <ShipMarker />
      <VectorText text={props.label} />
      <span
        class="game-menu-steps"
        style={{ '--widest': `${widthOf(props.widest)}em` }}
      >
        <Arrow side="left" name={props.left} onPress={() => step(-1)} />
        <VectorText text={props.text} />
        <Arrow side="right" name={props.right} onPress={() => step(1)} />
      </span>
    </div>
  )
}

export interface MenuNumberProps {
  label: string
  value: number
  lowest: number
  highest: number
  onChange: (value: number) => void
}

/** A row with a number. */
export const MenuNumber: Component<MenuNumberProps> = (props) => (
  <Stepper
    label={props.label}
    text={String(props.value)}
    widest={String(props.highest)}
    place={props.value}
    lowest={props.lowest}
    highest={props.highest}
    left={`Fewer ${props.label}`}
    right={`More ${props.label}`}
    onPlace={(value) => props.onChange(value)}
  />
)

export interface MenuWordProps<Word extends string> {
  label: string
  /** All words, in their order. The row shows them with a capital letter. */
  words: readonly Word[]
  value: Word
  onChange: (value: Word) => void
  isOff?: boolean
}

const capitalized = (word: string) =>
  word.charAt(0).toUpperCase() + word.slice(1)

/** A row with a choice of words. */
export function MenuWord<Word extends string>(props: MenuWordProps<Word>) {
  return (
    <Stepper
      label={props.label}
      text={capitalized(props.value)}
      widest={props.words
        .map(capitalized)
        .reduce((a, b) => (widthOf(b) > widthOf(a) ? b : a))}
      place={props.words.indexOf(props.value) + 1}
      lowest={1}
      highest={props.words.length}
      left={`Previous ${props.label}`}
      right={`Next ${props.label}`}
      isOff={props.isOff}
      onPlace={(place) => {
        const word = props.words[place - 1]
        if (word !== undefined) props.onChange(word)
      }}
    />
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
