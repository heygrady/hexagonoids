import { Vector2 } from '@babylonjs/core/Maths/math.vector'

import type { Outline } from '../types'

/** An outline, for a mesh builder of Babylon.js. */
export const toVectors = (outline: Outline): Vector2[] =>
  outline.map(([x, y]) => new Vector2(x, y))
