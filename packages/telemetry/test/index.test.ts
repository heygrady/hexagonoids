import { afterEach, expect, it, vi } from 'vite-plus/test'

import {
  defineEvent,
  record,
  type RecordedEvent,
  recordToPage,
  setSink,
  workerName,
} from '../src/index.js'

const order = defineEvent<{ price: number }>('shop.order')

afterEach(() => {
  setSink(undefined)
  vi.unstubAllGlobals()
})

it('does nothing until something is plugged in', () => {
  expect(() => record(order, { price: 1 })).not.toThrow()
})

it('passes each event on, with its name and the time', () => {
  const sink = vi.fn()
  setSink(sink)
  const before = Date.now()
  record(order, { price: 1 })
  record(order, { price: 2 }, ['a long list'])
  expect(sink.mock.calls).toEqual([
    [{ name: 'shop.order', at: expect.any(Number), fields: { price: 1 } }],
    [
      {
        name: 'shop.order',
        at: expect.any(Number),
        fields: { price: 2 },
        attachment: ['a long list'],
      },
    ],
  ])
  expect(sink.mock.calls[0]?.[0].at).toBeGreaterThanOrEqual(before)
})

it('never throws, whatever happens to the event', () => {
  const sink = vi.fn(() => {
    throw new Error('No space left')
  })
  setSink(sink)
  expect(() => record(order, { price: 1 })).not.toThrow()
  expect(sink).toHaveBeenCalledOnce()
})

it('brings what a worker records to the page', async () => {
  const name = workerName()
  expect(workerName()).toBe(name)

  // Another copy of the module, as a worker has one.
  vi.resetModules()
  vi.stubGlobal('name', name)
  const worker = await import('../src/index.js')
  worker.recordToPage()

  const arrived = new Promise<RecordedEvent>((resolve) => setSink(resolve))
  worker.record(order, { price: 3 })
  expect(await arrived).toMatchObject({
    name: 'shop.order',
    fields: { price: 3 },
  })
})

it('leaves a worker alone that has another name', () => {
  vi.stubGlobal('name', 'my worker')
  expect(recordToPage).not.toThrow()
})
