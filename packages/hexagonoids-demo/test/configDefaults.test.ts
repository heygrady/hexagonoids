import { describe, expect, it } from 'vite-plus/test'
import { LAB_ANALYSIS_DEFAULTS } from '../src/configDefaults.js'

describe('configDefaults', () => {
  it('contains positive numeric defaults', () => {
    const values = Object.values(LAB_ANALYSIS_DEFAULTS)

    for (const value of values) {
      expect(typeof value).toBe('number')
      expect(Number.isFinite(value)).toBe(true)
      expect(value).toBeGreaterThan(0)
    }
  })

  it('is serializable as plain JSON', () => {
    expect(() => JSON.stringify(LAB_ANALYSIS_DEFAULTS)).not.toThrow()
  })
})
