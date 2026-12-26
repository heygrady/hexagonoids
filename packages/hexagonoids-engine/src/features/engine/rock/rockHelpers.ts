import {
  ROCK_LARGE_SIZE,
  ROCK_LARGE_VALUE,
  ROCK_MEDIUM_SIZE,
  ROCK_MEDIUM_VALUE,
  ROCK_SMALL_SIZE,
  ROCK_SMALL_VALUE,
} from '../constants.js'

/** What a small, a medium and a large rock count for where rock is counted in large ones. */
export const ROCK_WORTH = {
  [ROCK_SMALL_SIZE]: 0.25,
  [ROCK_MEDIUM_SIZE]: 0.5,
  [ROCK_LARGE_SIZE]: 1,
} as const

export function rockValueForSize(size: 0 | 1 | 2): number {
  switch (size) {
    case ROCK_LARGE_SIZE:
      return ROCK_LARGE_VALUE
    case ROCK_MEDIUM_SIZE:
      return ROCK_MEDIUM_VALUE
    case ROCK_SMALL_SIZE:
      return ROCK_SMALL_VALUE
  }
}
