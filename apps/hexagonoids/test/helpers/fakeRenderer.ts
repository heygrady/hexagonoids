import { vi } from 'vite-plus/test'

import { createLists } from '../../src/components/hexagonoids/render/instances'
import type {
  Frame,
  Renderer,
} from '../../src/components/hexagonoids/render/renderer'

export type FakeRenderer = ReturnType<typeof createFakeRenderer>

/** Stands in for the renderer, which needs a graphics card. The test says when a picture is due. */
export function createFakeRenderer() {
  let frame: Frame | undefined
  let onLost = (_error: unknown) => {}
  const lists = createLists()
  const commit = vi.fn<Renderer['commit']>()
  const draw = vi.fn<Renderer['draw']>((each) => {
    if (frame === undefined) each(0)
  })
  const prepareMap = vi.fn()
  const dispose = vi.fn(() => {
    frame = undefined
  })
  const renderer: Renderer = {
    lists,
    commit,
    start: (each) => {
      frame = each
    },
    stop: () => {
      frame = undefined
    },
    draw,
    prepareMap,
    dispose,
  }
  return {
    lists,
    commit,
    draw,
    prepareMap,
    dispose,
    createRenderer: vi.fn(
      async (_canvas: HTMLCanvasElement, report: typeof onLost) => {
        onLost = report
        return renderer
      }
    ),
    loseGraphics: (error: unknown) => {
      dispose()
      onLost(error)
    },
    NoWebGpuError: class NoWebGpuError extends Error {},
    isRunning: () => frame !== undefined,
    /** Draw the next picture, if the renderer draws at all. */
    next: (milliseconds: number) => frame?.(milliseconds),
  }
}
