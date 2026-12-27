import type { IncomingMessage, ServerResponse } from 'node:http'

import { telemetryFolder } from './folder.js'
import { isLogsData, sessionOf, toLine } from './otlpFile.js'
import { openStore, type Store } from './store.js'

const LOGS = '/v1/logs'
const ATTACHMENTS = '/v1/attachments'

/** The most that one request may hold, in bytes. */
const MOST_BYTES = 2 * 1024 * 1024

const isLocal = (address: string | undefined) =>
  address === '::1' || /^(::ffff:)?127\./.test(address ?? '')

/** Only a page of this very server, opened on this computer, may send something. */
function isAllowed({ socket, headers }: IncomingMessage): boolean {
  const { host = '', origin } = headers
  return (
    isLocal(socket.remoteAddress) &&
    // Another site can point its own name to this computer.
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) &&
    (origin === `http://${host}` || origin === `https://${host}`)
  )
}

const isSession = (session: unknown): session is string =>
  typeof session === 'string' &&
  /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(session)

/** The body, or undefined when it is too long. */
async function read(request: IncomingMessage): Promise<string | undefined> {
  const parts: Buffer[] = []
  let bytes = 0
  for await (const part of request) {
    bytes += (part as Buffer).length
    // Read on, so that the answer arrives, but keep nothing.
    if (bytes <= MOST_BYTES) parts.push(part as Buffer)
  }
  return bytes > MOST_BYTES ? undefined : Buffer.concat(parts).toString()
}

function parse(body: string): unknown {
  try {
    return JSON.parse(body)
  } catch {
    return undefined
  }
}

/** Keeps logs, and gives the answer for the page. Undefined when they make no sense. */
function keepLogs(store: Store, data: unknown): object | undefined {
  if (!isLogsData(data)) return undefined
  const session = sessionOf(data)
  if (!isSession(session)) return undefined
  store.append(session, toLine(data))
  return {}
}

/** The same for an attachment. The answer has the name of its file, if there was room for it. */
function keepAttachment(store: Store, data: unknown): object | undefined {
  const { session, content } = (data ?? {}) as Record<string, unknown>
  if (!isSession(session) || content === undefined) return undefined
  const attachment = store.attach(session, JSON.stringify(content))
  return attachment === undefined ? {} : { attachment }
}

/**
 * Takes what pages send, in any Node server. It resolves to false when the request is for something else, and to true when it
 * is answered.
 */
export type Receiver = (
  request: IncomingMessage,
  response: ServerResponse
) => Promise<boolean>

export function createReceiver(
  store: Store = openStore(telemetryFolder())
): Receiver {
  try {
    store.tidy()
  } catch (error) {
    console.warn('The telemetry folder could not be tidied.', error)
  }

  return async (request, response) => {
    const [path] = (request.url ?? '').split('?')
    if (path !== LOGS && path !== ATTACHMENTS) return false
    const answer = (status: number, content: object = {}) => {
      // What nobody has read of it would cut off the answer.
      request.resume()
      response.writeHead(status, { 'content-type': 'application/json' })
      response.end(JSON.stringify(content))
      return true
    }
    if (request.method !== 'POST') return answer(405)
    if (!isAllowed(request)) return answer(403)
    if (request.headers['content-type'] !== 'application/json') {
      return answer(415)
    }
    try {
      const body = await read(request)
      if (body === undefined) return answer(413)
      const keep = path === LOGS ? keepLogs : keepAttachment
      const content = keep(store, parse(body))
      return content === undefined ? answer(400) : answer(200, content)
    } catch (error) {
      // The disk is full, or the page went away in the middle of it.
      console.warn('Telemetry was not written.', error)
      return answer(500)
    }
  }
}
