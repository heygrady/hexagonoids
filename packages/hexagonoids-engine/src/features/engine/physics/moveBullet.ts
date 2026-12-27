import type { BulletState } from '../types.js'

import { quaternionToUnitPointFastInPlace } from './latLng.js'
import {
  integrateAngularVelocity,
  integrateAngularVelocityFastInPlace,
} from './quaternionPhysics.js'

/**
 * Move a bullet by integrating its constant angular velocity.
 * Bullets have no thrust, friction, or turning — just constant linear motion.
 * Mutates `bullet.orientation`, `bullet.x`, `bullet.y`, `bullet.z`.
 *
 * @param bullet - The bullet state to mutate
 * @param dtMs - Time delta in milliseconds
 */
export const moveBullet = (
  bullet: BulletState,
  dtMs: number,
  useFastMath: boolean = true
): void => {
  const omega = bullet.angularVelocity
  if (omega.lengthSquared() < 1e-10) {
    return
  }

  const dtSeconds = dtMs / 1000
  if (useFastMath) {
    integrateAngularVelocityFastInPlace(bullet.orientation, omega, dtSeconds)
    quaternionToUnitPointFastInPlace(bullet.orientation, bullet)
  } else {
    bullet.orientation = integrateAngularVelocity(
      bullet.orientation,
      omega,
      dtSeconds
    )
    quaternionToUnitPointFastInPlace(bullet.orientation, bullet)
  }
}
