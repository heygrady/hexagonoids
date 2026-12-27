import type { MenuKey } from './routeKey'

export const INITIALS_LENGTH = 3

/** The rows below the letters. Both save. */
export const AGAIN_PLACE = INITIALS_LENGTH
export const BACK_PLACE = INITIALS_LENGTH + 1

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

export interface InitialsEntry {
  letters: string
  /** The letter being changed, counted from zero, or one of the rows. */
  place: number
  /** The player has changed something. */
  changed: boolean
}

export function isInitials(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Z]{3}$/.test(value)
}

/** It starts with the initials from last time. Nobody has to enter them again. */
export function startEntry(lastInitials: string | null): InitialsEntry {
  return lastInitials === null
    ? { letters: 'AAA', place: 0, changed: false }
    : { letters: lastInitials, place: AGAIN_PLACE, changed: false }
}

const clampPlace = (place: number) => Math.max(0, Math.min(BACK_PLACE, place))

export function moveTo(entry: InitialsEntry, place: number): InitialsEntry {
  return { ...entry, place: clampPlace(place) }
}

function replaceLetter(entry: InitialsEntry, letter: string): InitialsEntry {
  const { letters, place } = entry
  return {
    ...entry,
    letters: letters.slice(0, place) + letter + letters.slice(place + 1),
    changed: true,
  }
}

/** Typing on a row starts again at the first letter. */
export function typeLetter(
  entry: InitialsEntry,
  letter: string
): InitialsEntry {
  const place = entry.place < INITIALS_LENGTH ? entry.place : 0
  return moveTo(replaceLetter({ ...entry, place }, letter), place + 1)
}

/** The next or the previous letter of the alphabet, going round at the ends. */
export function stepLetter(entry: InitialsEntry, by: 1 | -1): InitialsEntry {
  const letter = entry.letters[entry.place]
  if (letter === undefined) return entry
  const index = ALPHABET.indexOf(letter) + by + ALPHABET.length
  return replaceLetter(entry, ALPHABET.charAt(index % ALPHABET.length))
}

/** What the player does next, once the initials are saved. */
export type AfterInitials = 'again' | 'back'

/**
 * What a key does while the initials are on the screen.
 *
 * One press plays again. Only somebody who is entering letters goes on to the next one with it.
 */
export function pressInitialsKey(
  entry: InitialsEntry,
  key: MenuKey
): InitialsEntry | AfterInitials {
  if (typeof key === 'object') return typeLetter(entry, key.letter)

  const { place, changed } = entry
  const isLetter = place < INITIALS_LENGTH
  switch (key) {
    case 'up':
      if (isLetter) return stepLetter(entry, 1)
      return moveTo(entry, place === BACK_PLACE ? AGAIN_PLACE : 0)
    case 'down':
      return isLetter ? stepLetter(entry, -1) : moveTo(entry, BACK_PLACE)
    case 'left':
    case 'erase':
      return moveTo(entry, isLetter ? place - 1 : INITIALS_LENGTH - 1)
    case 'right':
      return moveTo(entry, place + 1)
    case 'choose':
      if (isLetter && changed) return moveTo(entry, place + 1)
      return place === BACK_PLACE ? 'back' : 'again'
    case 'leave':
      return 'back'
  }
}
