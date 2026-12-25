import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TestingLibraryMatchers } from '@testing-library/jest-dom/matchers'

// Vitest's own types come from inside vite-plus, so they cannot be extended by name here. Its
// assertions include those of Chai, which are global.
declare global {
  namespace Chai {
    interface Assertion extends TestingLibraryMatchers<unknown, void> {
      equalsWithEpsilon(expected: Vector3, epsilon?: number): void
    }
  }
}
