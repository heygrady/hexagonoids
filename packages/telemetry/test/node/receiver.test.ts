import { createServer, request, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'

import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vite-plus/test'

import { createReceiver } from '../../src/node/index.js'
import { logs, SESSION } from '../logs.js'

const store = {
  append: vi.fn(),
  attach: vi.fn((): string | undefined => 'a-file.1.json'),
  tidy: vi.fn(),
}
const good = logs(SESSION, [[5, 'hello']])

let server: Server
let port: number

beforeAll(async () => {
  const receive = createReceiver(store)
  server = createServer(async (incoming, response) => {
    if (!(await receive(incoming, response))) response.end('the page')
  })
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve)
  })
  port = (server.address() as AddressInfo).port
})
afterAll(() => server.close())
beforeEach(() => {
  vi.clearAllMocks()
})

interface Sent {
  method?: string
  path?: string
  body?: unknown
  headers?: Record<string, string>
}

/** Not `fetch`, which does not let a test choose the host. */
const send = ({
  method = 'POST',
  path = '/v1/logs',
  body = good,
  headers = {},
}: Sent = {}) =>
  new Promise<[status: number | undefined, text: string]>((resolve, reject) => {
    const host = `localhost:${port}`
    const sending = request({
      agent: false,
      port,
      host: '127.0.0.1',
      method,
      path,
      headers: {
        host,
        origin: `http://${host}`,
        'content-type': 'application/json',
        ...headers,
      },
    })
    sending.on('response', (response) => {
      let text = ''
      response.on('data', (part) => (text += part))
      response.on('end', () => resolve([response.statusCode, text]))
    })
    sending.on('error', reject)
    sending.end(typeof body === 'string' ? body : JSON.stringify(body))
  })

it('tidies up when it starts', () => {
  createReceiver(store)
  expect(store.tidy).toHaveBeenCalledOnce()
})

it('keeps the logs that a page sends, on one line', async () => {
  expect(await send()).toEqual([200, '{}'])
  const line = `${JSON.stringify(good)}\n`
  expect(store.append).toHaveBeenCalledExactlyOnceWith(SESSION, line)
})

it('keeps an attachment, and says how it named the file', async () => {
  const body = { session: SESSION, content: { a: [1] } }
  const path = '/v1/attachments'
  expect(await send({ path, body })).toEqual([
    200,
    '{"attachment":"a-file.1.json"}',
  ])
  expect(store.attach).toHaveBeenCalledExactlyOnceWith(SESSION, '{"a":[1]}')

  store.attach.mockReturnValueOnce(undefined)
  expect(await send({ path, body })).toEqual([200, '{}'])
  expect(await send({ path, body: { content: 1 } })).toEqual([400, '{}'])
  expect(await send({ path, body: { session: SESSION } })).toEqual([400, '{}'])
})

it('leaves everything else to the server', async () => {
  expect(await send({ path: '/' })).toEqual([200, 'the page'])
  expect(await send({ path: '/v1/logs/more' })).toEqual([200, 'the page'])
  expect(await send({ method: 'GET' })).toEqual([405, '{}'])
  expect(store.append).not.toHaveBeenCalled()
})

it.each([
  ['another site', 403, { origin: 'https://example.com' }],
  ['another port', 403, { origin: 'http://localhost:1' }],
  ['a page without an origin', 403, { origin: 'null' }],
  [
    'a name that points here',
    403,
    { host: 'example.com', origin: 'http://example.com' },
  ],
  ['a form', 415, { 'content-type': 'text/plain' }],
])('takes nothing from %s', async (_, status, headers) => {
  for (const path of ['/v1/logs', '/v1/attachments']) {
    expect(await send({ path, headers })).toEqual([status, '{}'])
  }
  expect(store.append).not.toHaveBeenCalled()
  expect(store.attach).not.toHaveBeenCalled()
})

it.each([
  ['no JSON', '{'],
  ['nothing', 'null'],
  ['no logs', { resourceLogs: [] }],
  ['other data', { resourceSpans: [{}] }],
  ['a session that is a path', logs('../../somewhere', [[1, 'a']])],
  ['no session', logs(undefined, [[1, 'a']])],
  [
    'two sessions',
    {
      resourceLogs: [
        ...good.resourceLogs,
        ...logs(SESSION.replace('0', '1'), []).resourceLogs,
      ],
    },
  ],
  ['an event without a time', logs(SESSION, [[Number.NaN, 'a']])],
])('refuses %s', async (_, body) => {
  expect(await send({ body })).toEqual([400, '{}'])
  expect(store.append).not.toHaveBeenCalled()
})

it('refuses more than two megabytes', async () => {
  const body = logs(SESSION, [[1, 'x'.repeat(3_000_000)]])
  expect(await send({ body })).toEqual([413, '{}'])
  expect(store.append).not.toHaveBeenCalled()
})

it('answers when it cannot write', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  store.append.mockImplementationOnce(() => {
    throw new Error('No space left')
  })
  expect(await send()).toEqual([500, '{}'])
  expect(warn).toHaveBeenCalledOnce()
  warn.mockRestore()
})
