import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'

import { startTelemetry } from '../src/browser.js'
import { defineEvent, record, setSink } from '../src/index.js'
import {
  createReceiver,
  openStore,
  readSessions,
  serveSite,
} from '../src/node/index.js'

const said = defineEvent<{ text: string; points?: Record<string, number> }>(
  'test.said'
)

// The whole way, from the page to the file. In Node, OpenTelemetry takes its exporter for Node, which sends the same.
let page: EventTarget
let folder: string
let server: Server

beforeEach(async () => {
  page = new EventTarget()
  folder = mkdtempSync(join(tmpdir(), 'telemetry-'))
  server = await serveSite(folder, 0, createReceiver(openStore(folder)))
  vi.stubGlobal('innerWidth', 800)
  vi.stubGlobal('innerHeight', 450)
  vi.stubGlobal('devicePixelRatio', 2)
  vi.stubGlobal('addEventListener', page.addEventListener.bind(page))
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })

  const origin = `http://localhost:${(server.address() as AddressInfo).port}`
  // A browser says by itself where the page is from.
  const headers = { origin }
  startTelemetry({
    endpoint: origin,
    headers,
    facts: { 'service.name': 'test' },
  })
})
afterEach(() => {
  setSink(undefined)
  vi.useRealTimers()
  vi.unstubAllGlobals()
  server.closeAllConnections()
  server.close()
  rmSync(folder, { recursive: true })
})

/** The real one, for the time that the network takes. */
const { setTimeout: realTimeout } = globalThis

/**
 * The only session, as soon as something of it has arrived. The seconds of the page fly by, but not too fast: a request gives up
 * after ten of them, and the network is real.
 */
async function arrived() {
  for (let i = 0; i < 1000; i++) {
    await vi.advanceTimersByTimeAsync(100)
    await new Promise((resolve) => realTimeout(resolve, 5))
    const [session, ...others] = readSessions(folder)
    if (session === undefined) continue
    expect(others).toHaveLength(0)
    return session
  }
  throw new Error('Nothing has arrived')
}

it('sends the events of some seconds together', async () => {
  const before = Date.now()
  record(said, { text: 'a' })
  record(said, { text: 'b', points: { me: 5, you: 0.5 } })
  const { facts, events } = await arrived()
  expect(facts).toMatchObject({
    'session.id': expect.stringMatching(/^[0-9a-f-]{36}$/),
    'service.name': 'test',
    'browser.window': '800x450',
    'browser.pixel_ratio': 2,
    'browser.cores': expect.any(Number),
  })
  const at = expect.any(Number)
  expect(events).toEqual([
    { name: 'test.said', at, fields: { text: 'a' } },
    {
      name: 'test.said',
      at,
      fields: { text: 'b', points: { me: 5, you: 0.5 } },
    },
  ])
  expect(Math.abs((events[0]?.at ?? 0) - before)).toBeLessThan(1000)
  const [file = ''] = readdirSync(folder)
  expect(readFileSync(join(folder, file), 'utf8').match(/\n/g)).toHaveLength(1)
})

it.each([
  ['a program drives', { webdriver: true, userAgent: 'Chrome' }],
  ['has no window', { webdriver: false, userAgent: 'HeadlessChrome/149' }],
])('leaves out a browser that %s, unless it is told to', async (_, browser) => {
  setSink(undefined)
  vi.stubGlobal('navigator', { ...browser, hardwareConcurrency: 8 })
  const { port } = server.address() as AddressInfo
  const endpoint = `http://localhost:${port}`
  const options = { endpoint, headers: { origin: endpoint }, facts: {} }
  startTelemetry(options)
  record(said, { text: 'a' })
  await vi.advanceTimersByTimeAsync(60_000)
  expect(readdirSync(folder)).toEqual([])

  startTelemetry({ ...options, recordsAutomation: true })
  record(said, { text: 'b' })
  const { events } = await arrived()
  expect(events.map(({ fields }) => fields)).toEqual([{ text: 'b' }])
})

it('writes nothing for a page that was only opened', async () => {
  await vi.advanceTimersByTimeAsync(60_000)
  expect(readdirSync(folder)).toEqual([])
})

it('sends an attachment by itself, and the event says which file it is', async () => {
  record(said, { text: 'a' }, { large: true })
  const { name, events } = await arrived()
  const attachment = `${name}.1.json`
  expect(events[0]?.fields).toEqual({ text: 'a', attachment })
  expect(JSON.parse(readFileSync(join(folder, attachment), 'utf8'))).toEqual({
    large: true,
  })
})

it('sends the event also when the attachment is too large', async () => {
  record(said, { text: 'a' }, 'x'.repeat(3_000_000))
  const { events } = await arrived()
  expect(events[0]?.fields).toEqual({ text: 'a' })
})

it('records an error that nobody caught, once', async () => {
  for (let i = 0; i < 3; i++) {
    const event = new Event('error')
    page.dispatchEvent(Object.assign(event, { message: 'It broke' }))
  }
  const { events } = await arrived()
  expect(events).toEqual([
    {
      name: 'exception',
      at: expect.any(Number),
      fields: { 'exception.message': 'It broke' },
    },
  ])
})
