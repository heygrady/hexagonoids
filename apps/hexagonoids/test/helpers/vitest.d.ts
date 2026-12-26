import type { TestingLibraryMatchers } from '@testing-library/jest-dom/matchers'

// Vitest's own types come from inside vite-plus, so they cannot be extended by name here. Its
// assertions include those of Chai, which are global.
declare global {
  namespace Chai {
    // oxlint-disable-next-line typescript/no-empty-object-type -- it only adds the matchers
    interface Assertion extends TestingLibraryMatchers<unknown, void> {}
  }
}
