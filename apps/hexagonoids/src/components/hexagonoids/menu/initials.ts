import type { MenuKey } from './routeKey'

export const INITIALS_LENGTH = 3

/** The place after the last letter: the Save row. */
export const SAVE_PLACE = INITIALS_LENGTH

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

export interface InitialsEntry {
  letters: string
  /** The letter being changed, counted from zero, or `SAVE_PLACE`. */
  place: number
}

export function isInitials(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Z]{3}$/.test(value)
}

/** With the initials from last time, one press saves. */
export function startEntry(lastInitials: string | null): InitialsEntry {
  return lastInitials === null
    ? { letters: 'AAA', place: 0 }
    : { letters: lastInitials, place: SAVE_PLACE }
}

const clampPlace = (place: number) => Math.max(0, Math.min(SAVE_PLACE, place))

export function moveTo(entry: InitialsEntry, place: number): InitialsEntry {
  return { ...entry, place: clampPlace(place) }
}

function replaceLetter(entry: InitialsEntry, letter: string): InitialsEntry {
  const { letters, place } = entry
  return {
    ...entry,
    letters: letters.slice(0, place) + letter + letters.slice(place + 1),
  }
}

/** Typing on the Save row starts again at the first letter. */
export function typeLetter(
  entry: InitialsEntry,
  letter: string
): InitialsEntry {
  const place = entry.place === SAVE_PLACE ? 0 : entry.place
  return moveTo(replaceLetter({ ...entry, place }, letter), place + 1)
}

/** The next or the previous letter of the alphabet, going round at the ends. */
export function stepLetter(entry: InitialsEntry, by: 1 | -1): InitialsEntry {
  const letter = entry.letters[entry.place]
  if (letter === undefined) return entry
  const index = ALPHABET.indexOf(letter) + by + ALPHABET.length
  return replaceLetter(entry, ALPHABET.charAt(index % ALPHABET.length))
}

/** What a key does on the initials screen. */
export function pressInitialsKey(
  entry: InitialsEntry,
  key: MenuKey
): InitialsEntry | 'save' {
  if (typeof key === 'object') return typeLetter(entry, key.letter)

  const saving = entry.place === SAVE_PLACE
  switch (key) {
    case 'up':
      return saving ? moveTo(entry, 0) : stepLetter(entry, 1)
    case 'down':
      return stepLetter(entry, -1)
    case 'left':
    case 'erase':
      return moveTo(entry, entry.place - 1)
    case 'right':
      return moveTo(entry, entry.place + 1)
    case 'choose':
      return saving ? 'save' : moveTo(entry, entry.place + 1)
    case 'save':
      return 'save'
  }
}
