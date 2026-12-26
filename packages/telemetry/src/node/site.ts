import { createReadStream, statSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { extname, join, resolve, sep } from 'node:path'

import { createReceiver, type Receiver } from './receiver.js'

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.map': 'application/json',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
}

/** The file for an address, or undefined. */
function fileFor(root: string, url: string): string | undefined {
  try {
    const { pathname } = new URL(url, 'http://localhost')
    const path = resolve(join(root, decodeURIComponent(pathname)))
    if (path !== root && !path.startsWith(root + sep)) return undefined
    const file = statSync(path).isDirectory() ? join(path, 'index.html') : path
    return statSync(file).isFile() ? file : undefined
  } catch {
    return undefined
  }
}

/** Serves a finished build on this computer only, and takes what its pages record. */
export function serveSite(
  folder: string,
  port: number,
  receive: Receiver = createReceiver()
): Promise<Server> {
  const root = resolve(folder)
  const server = createServer(async (request, response) => {
    if (await receive(request, response)) return
    const file = fileFor(root, request.url ?? '/')
    if (file === undefined) {
      response.writeHead(404).end('Not found')
      return
    }
    response.writeHead(200, {
      'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
      // Another build may be here a moment later.
      'cache-control': 'no-store',
    })
    createReadStream(file).pipe(response)
  })
  return new Promise((done, fail) => {
    server.once('error', fail)
    server.listen(port, 'localhost', () => done(server))
  })
}
