import type { PlayerInputState } from '@heygrady/hexagonoids-engine'

/** The keys that fly the ship, in lower case. */
const FLIGHT_KEYS: Record<string, keyof PlayerInputState> = {
  a: 'left',
  arrowleft: 'left',
  d: 'right',
  arrowright: 'right',
  w: 'thrust',
  arrowup: 'thrust',
  s: 'fire',
  arrowdown: 'fire',
  ' ': 'fire',
}

/** What a key does in flight, or undefined when it does nothing. */
export function flightControl(key: string): keyof PlayerInputState | undefined {
  return FLIGHT_KEYS[key.toLowerCase()]
}

export interface InputBridge extends PlayerInputState {
  press: (key: string) => void
  release: (key: string) => void
  reset: () => void
}

/**
 * What the player holds down, for the engine. A plain object, because the game
 * loop reads it once per frame and outside Solid's tracking.
 */
export function createInputBridge(): InputBridge {
  const set = (key: string, down: boolean) => {
    const control = flightControl(key)
    if (control !== undefined) inputs[control] = down
  }
  const inputs: InputBridge = {
    left: false,
    right: false,
    thrust: false,
    fire: false,
    press: (key) => set(key, true),
    release: (key) => set(key, false),
    reset: () => {
      inputs.left = false
      inputs.right = false
      inputs.thrust = false
      inputs.fire = false
    },
  }
  return inputs
}
