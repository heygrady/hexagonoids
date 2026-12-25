import { expect, it } from 'vite-plus/test'
import { createInputBridge } from '../../src/components/hexagonoids/engine/inputBridge'

const none = { left: false, right: false, thrust: false, fire: false }

it.each([
  ['left', ['a', 'A', 'ArrowLeft']],
  ['right', ['d', 'D', 'ArrowRight']],
  ['thrust', ['w', 'W', 'ArrowUp']],
  ['fire', ['s', 'S', 'ArrowDown', ' ']],
])('holds %s while one of %j is down', (control, keys) => {
  const inputs = createInputBridge()
  for (const key of keys) {
    inputs.press(key)
    expect(inputs).toMatchObject({ ...none, [control]: true })
    inputs.release(key)
    expect(inputs).toMatchObject(none)
  }
})

it('ignores other keys', () => {
  const inputs = createInputBridge()
  inputs.press('Enter')
  expect(inputs).toMatchObject(none)
})

it('lets go of everything at once', () => {
  const inputs = createInputBridge()
  for (const key of ['a', 'd', 'w', 's']) inputs.press(key)
  inputs.reset()
  expect(inputs).toMatchObject(none)
})
