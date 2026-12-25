import { vi } from 'vite-plus/test'

/**
 * Stands in for the browser's storage. Newer Node versions have an unusable
 * `localStorage` of their own. Undo it with `vi.unstubAllGlobals()`.
 */
export function stubStorage(saved = new Map<string, string>()) {
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  })
  return saved
}

/** Storage that the browser refuses to open, as in some private windows. */
export function blockStorage() {
  const refuse = () => {
    throw new DOMException('Access is denied', 'SecurityError')
  }
  vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse })
}
