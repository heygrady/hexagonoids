import { Quaternion } from '@babylonjs/core/Maths/math.vector'
import type { Quaternion as EngineQuaternion } from '@heygrady/hexagonoids-engine'

/** A rotation of the engine, for a Babylon.js node. */
export const toBabylon = ({ x, y, z, w }: EngineQuaternion): Quaternion =>
  new Quaternion(x, y, z, w)
