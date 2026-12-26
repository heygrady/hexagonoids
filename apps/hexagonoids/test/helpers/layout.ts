import { vi } from 'vite-plus/test'

/** jsdom has no layout, so tests say how large the canvas is, and whether it is in view. Nobody here minds motion. */
export function stubLayout() {
  let reportView = (_part: number) => {}
  let reportSize = () => {}
  const size = { width: 1280, height: 720 }
  vi.stubGlobal('matchMedia', () => ({ matches: false }))

  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(report: IntersectionObserverCallback) {
        reportView = (intersectionRatio) => {
          const entry = {
            intersectionRatio,
            intersectionRect: { height: size.height * intersectionRatio },
            rootBounds: { height: 900 },
          } as IntersectionObserverEntry
          report([entry], this as unknown as IntersectionObserver)
        }
      }
      observe() {}
      disconnect() {
        reportView = () => {}
      }
    }
  )
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(report: () => void) {
        reportSize = report
      }
      observe() {}
      disconnect() {
        reportSize = () => {}
      }
    }
  )
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(
    () => size.width
  )
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(
    () => size.height
  )

  return {
    setInView: (isInView: boolean) => reportView(isInView ? 1 : 0),
    resize: (width: number, height: number) => {
      Object.assign(size, { width, height })
      reportSize()
    },
  }
}
