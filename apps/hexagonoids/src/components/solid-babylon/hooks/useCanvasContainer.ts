import { useScene } from './useScene'

/** The element around the canvas. HTML that lies over the game goes in there. */
export const useCanvasContainer = (): HTMLElement => {
  const container = useScene().getEngine().getRenderingCanvas()?.parentElement
  if (container == null) {
    throw new Error('useCanvasContainer: the canvas is not on the page')
  }
  return container
}
