import { createContext, type JSX, useContext } from 'solid-js'

import { createInputBridge, type InputBridge } from './inputBridge'

const InputBridgeContext = createContext<InputBridge>()

/** What the player holds down right now. */
export const useInputs = (): InputBridge => {
  const inputs = useContext(InputBridgeContext)
  if (inputs == null) {
    throw new Error('useInputs: must be inside InputBridgeProvider')
  }
  return inputs
}

export function InputBridgeProvider(props: { children: JSX.Element }) {
  return (
    <InputBridgeContext.Provider value={createInputBridge()}>
      {props.children}
    </InputBridgeContext.Provider>
  )
}
