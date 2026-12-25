import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { expect } from 'vite-plus/test'

expect.extend({
  equalsWithEpsilon(received: Vector3, expected: Vector3, epsilon?: number) {
    const pass = received.equalsWithEpsilon(expected, epsilon)

    if (pass) {
      return {
        message: () =>
          `Expected ${received.toString()} not to equal ${expected.toString()} with epsilon tolerance.`,
        expected,
        actual: received,
        pass: true,
      }
    } else {
      return {
        message: () =>
          `Expected ${received.toString()} to equal ${expected.toString()} with epsilon tolerance.`,
        expected,
        actual: received,
        pass: false,
      }
    }
  },
})
