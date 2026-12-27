import { type Component, createMemo } from 'solid-js'

import { TEXT_HEIGHT } from '../hud/glyphs'
import { textToPath } from '../hud/textPath'

export interface VectorTextProps {
  text: string
  /** All digits are equally wide. */
  tabular?: boolean
}

/** Words drawn as white lines, with the same words for screen readers. */
export const VectorText: Component<VectorTextProps> = (props) => {
  const path = createMemo(() => textToPath(props.text, props.tabular))

  return (
    <span class="vector-text">
      <span class="sr-only">{props.text}</span>
      <svg aria-hidden="true" viewBox={`0 0 ${path().width} ${TEXT_HEIGHT}`}>
        <path d={path().d} />
      </svg>
    </span>
  )
}
