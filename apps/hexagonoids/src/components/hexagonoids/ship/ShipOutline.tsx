import type { Component } from 'solid-js'

import type { Outline } from '../types'
import { SHIP_SHAPES, type ShipLook } from './shipShapes'

const toPath = (corners: Outline) =>
  `M${corners.map(([x, y]) => `${x} ${y}`).join('L')}Z`

/** A ship on the page, in lines, with its nose to the right. */
export const ShipOutline: Component<{ look: ShipLook }> = (props) => {
  const path = () => {
    const { outline, holes } = SHIP_SHAPES[props.look]
    return [outline, ...holes].map(toPath).join('')
  }

  return (
    <svg class="ship-outline" aria-hidden="true" viewBox="-40 -38 96 76">
      <path d={path()} />
    </svg>
  )
}
