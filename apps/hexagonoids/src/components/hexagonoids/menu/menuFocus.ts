import type { MenuKey } from './routeKey'

/** The rows that can have the focus. */
const rowsIn = (menu: HTMLElement) => [
  ...menu.querySelectorAll<HTMLElement>(
    '.game-menu-row:not([aria-disabled="true"])'
  ),
]

/** Focus the row that a screen starts on. */
export function focusFirstRow(menu: HTMLElement): void {
  const row = menu.querySelector<HTMLElement>('[data-focus-first]')
  const first = row ?? rowsIn(menu)[0]
  first?.focus({ preventScroll: true })
}

/**
 * Move through the rows, change a number or a word, or pick a row. `lastRow` stands in when the focus has
 * left the menu, for example after a click on the text below the game.
 */
export function pressRowKey(
  menu: HTMLElement,
  key: MenuKey,
  lastRow: HTMLElement | null
): void {
  const rows = rowsIn(menu)
  const focused = rows.findIndex((row) => row === document.activeElement)
  const current = focused >= 0 ? focused : rows.findIndex((r) => r === lastRow)

  if (key === 'choose') {
    rows[Math.max(0, current)]?.click()
    return
  }
  if (key === 'left' || key === 'right') {
    // Only a row with a number or a word has arrows.
    rows[Math.max(0, current)]
      ?.querySelector<HTMLElement>(`[data-arrow="${key}"]`)
      ?.click()
    return
  }
  if (key !== 'up' && key !== 'down') return
  const step = focused < 0 ? 0 : key === 'up' ? -1 : 1
  const next = (Math.max(0, current) + step + rows.length) % rows.length
  rows[next]?.focus({ preventScroll: true })
}
