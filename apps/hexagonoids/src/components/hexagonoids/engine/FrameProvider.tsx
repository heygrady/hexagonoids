import { useGameState } from '@heygrady/hexagonoids-engine/solid'
import type { JSX } from '@solidjs/web'
import { createContext, onCleanup, useContext } from 'solid-js'

import { createFrame, type GameFrame } from '../frame/frame'
import { useEngineHooks } from './EngineProvider'

type Move = (milliseconds: number) => void
type Look = () => void

interface FrameContextValue {
  frame: GameFrame
  moves: Set<Move>
  looks: Set<Look>
}

const FrameContext = createContext<FrameContextValue | null>(null)

const useFrameContext = (): FrameContextValue => {
  const context = useContext(FrameContext)
  if (context == null) {
    throw new Error('useFrame: must be inside FrameProvider')
  }
  return context
}

/** What works out each picture from the state of the game. */
export const useFrame = (): GameFrame => useFrameContext().frame

/**
 * Move the game on before each picture, until the component goes. `move` gets the milliseconds since the last
 * picture. It is not called while the game is paused or out of view.
 */
export function onTick(move: Move): void {
  const { moves } = useFrameContext()
  moves.add(move)
  onCleanup(() => moves.delete(move))
}

/** Look at the game before each picture, once everything has moved. Until the component goes. */
export function onPicture(look: Look): void {
  const { looks } = useFrameContext()
  looks.add(look)
  onCleanup(() => looks.delete(look))
}

/** For the canvas: moves the game on by some milliseconds. */
export function useTick(): Move {
  const { moves, looks } = useFrameContext()
  return (milliseconds) => {
    for (const move of moves) move(milliseconds)
    for (const look of looks) look()
  }
}

/** Makes the frame, and lets the engine ask it what is on screen and what touches. */
export function FrameProvider(props: { children: JSX.Element }) {
  // The canvas says how large it is before the first picture.
  const frame = createFrame(useGameState(), 1, 1)
  Object.assign(useEngineHooks(), frame.hooks)
  const context = { frame, moves: new Set<Move>(), looks: new Set<Look>() }

  return <FrameContext value={context}>{props.children}</FrameContext>
}
