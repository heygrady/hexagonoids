import type { Vector3 } from '@babylonjs/core/Maths/math.vector'

// Vitest's own types come from inside vite-plus, so they cannot be extended by name here. Its
// assertions include those of Chai, which are global.
declare global {
  namespace Chai {
    interface Assertion {
      equalsWithEpsilon(expected: Vector3, epsilon?: number): void
    }
  }
}
