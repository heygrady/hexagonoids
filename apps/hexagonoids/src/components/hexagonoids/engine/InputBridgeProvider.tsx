import type { JSX } from '@solidjs/web'
import { createContext, useContext } from 'solid-js'

import { createInputBridge, type InputBridge } from './inputBridge'

const InputBridgeContext = createContext<InputBridge | null>(null)

/** What the player holds down right now. */
export const useInputs = (): InputBridge => {
  const inputs = useContext(InputBridgeContext)
  if (inputs == null) {
    throw new Error('useInputs: must be inside InputBridgeProvider')
  }
  return inputs
}

export function InputBridgeProvider(props: { children: JSX.Element }) {
  const inputs = createInputBridge()
  return (
    <InputBridgeContext value={inputs}>{props.children}</InputBridgeContext>
  )
}
