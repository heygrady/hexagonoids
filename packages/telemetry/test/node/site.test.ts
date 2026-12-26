import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { request, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, expect, it, vi } from 'vite-plus/test'

import { createReceiver, serveSite } from '../../src/node/index.js'
import { logs, SESSION } from '../logs.js'

const store = { append: vi.fn(), attach: vi.fn(), tidy: vi.fn() }
let parent: string
let server: Server
let port: number

beforeAll(async () => {
  parent = mkdtempSync(join(tmpdir(), 'site-'))
  mkdirSync(join(parent, 'dist/play'), { recursive: true })
  mkdirSync(join(parent, 'dist/empty'))
  writeFileSync(join(parent, 'secret.txt'), 'secret')
  writeFileSync(join(parent, 'dist/index.html'), 'home')
  writeFileSync(join(parent, 'dist/play/index.html'), 'play')
  writeFileSync(join(parent, 'dist/a b.js'), '1')
  server = await serveSite(join(parent, 'dist'), 0, createReceiver(store))
  port = (server.address() as AddressInfo).port
})
afterAll(() => {
  server.close()
  rmSync(parent, { recursive: true })
})

/** `fetch` tidies an address before it sends it, and a wrong one has to arrive here. */
const get = (path: string) =>
  new Promise<[status?: number, type?: string]>((resolve, reject) => {
    request({ agent: false, host: 'localhost', port, path }, (response) => {
      response.resume()
      resolve([response.statusCode, response.headers['content-type']] as never)
    })
      .on('error', reject)
      .end()
  })

it('serves the files of a build', async () => {
  expect(await get('/')).toEqual([200, 'text/html'])
  expect(await get('/play?x=1')).toEqual([200, 'text/html'])
  expect(await get('/a%20b.js')).toEqual([200, 'text/javascript'])
  expect((await get('/nothing'))[0]).toBe(404)
  expect((await get('/empty'))[0]).toBe(404)
})

it('serves nothing from outside of it', async () => {
  for (const path of [
    '/../secret.txt',
    '/%2e%2e/secret.txt',
    '/..%2fsecret.txt',
    '/%',
  ]) {
    expect((await get(path))[0]).toBe(404)
  }
})

it('takes what its pages record', async () => {
  const origin = `http://localhost:${port}`
  const response = await fetch(`${origin}/v1/logs`, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify(logs(SESSION, [[1, 'a']])),
  })
  expect(response.status).toBe(200)
  expect(store.append).toHaveBeenCalledOnce()
})
