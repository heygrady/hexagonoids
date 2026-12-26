import { type AnyValue, SeverityNumber } from '@opentelemetry/api'
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http'
import { resourceFromAttributes } from '@opentelemetry/resources'
import {
  BatchLogRecordProcessor,
  LoggerProvider,
} from '@opentelemetry/sdk-logs'

import { defineEvent, record, setSink } from './index.js'

/** How long events are collected before they are sent, in milliseconds. */
const SEND_EVERY = 5000

/** An error that nothing in the app has caught. The name and the field are OpenTelemetry's. */
const exception = defineEvent<{ 'exception.message': string }>('exception')

/** Records each different message once. An error in a loop would fill everything. */
function recordErrors() {
  const known = new Set<string>()
  const add = (message: string) => {
    if (known.has(message)) return
    known.add(message)
    record(exception, { 'exception.message': message })
  }
  addEventListener('error', ({ message }) => add(message))
  addEventListener('unhandledrejection', ({ reason }) => add(String(reason)))
}

export interface TelemetryOptions {
  /** The address of a server that takes OTLP, without `/v1/logs`. Empty for the server of the page. */
  endpoint: string
  headers?: Record<string, string>
  /** What is true for the whole session, such as the version of the app. */
  facts: Record<string, string | number | boolean>
  /** Also record a browser that nobody sits in front of. Otherwise the runs of a test mix with what people did. */
  recordsAutomation?: boolean
}

/** Whether a program drives this browser, or it has no window. */
const isAutomated = () =>
  navigator.webdriver || navigator.userAgent.includes('Headless')

/** Sends everything that this page and its workers record, as OpenTelemetry logs. In a browser of a test it does nothing. */
export function startTelemetry({
  endpoint,
  headers = {},
  facts,
  recordsAutomation = false,
}: TelemetryOptions): void {
  if (isAutomated() && !recordsAutomation) return
  const session = crypto.randomUUID()
  const exporter = new OTLPLogExporter({ url: `${endpoint}/v1/logs`, headers })
  const provider = new LoggerProvider({
    resource: resourceFromAttributes({
      'session.id': session,
      'user_agent.original': navigator.userAgent,
      'browser.cores': navigator.hardwareConcurrency,
      'browser.window': `${innerWidth}x${innerHeight}`,
      'browser.pixel_ratio': devicePixelRatio,
      ...facts,
    }),
    processors: [
      // It also sends when the page is hidden or closed.
      new BatchLogRecordProcessor({
        exporter,
        scheduledDelayMillis: SEND_EVERY,
      }),
    ],
  })
  const logger = provider.getLogger('@heygrady/telemetry')

  /** Leaves something large with the receiver, which says how it named the file. */
  const attach = async (content: unknown): Promise<object> => {
    try {
      const response = await fetch(`${endpoint}/v1/attachments`, {
        method: 'POST',
        headers: { ...headers, 'content-type': 'application/json' },
        body: JSON.stringify({ session, content }),
      })
      return response.ok ? ((await response.json()) as object) : {}
    } catch {
      return {}
    }
  }

  setSink(({ name, at, fields, attachment }) => {
    const emit = (more: object) =>
      logger.emit({
        eventName: name,
        timestamp: at,
        ...(name === exception.name && {
          severityNumber: SeverityNumber.ERROR,
        }),
        attributes: { ...fields, ...more } as Record<string, AnyValue>,
      })
    if (attachment === undefined) emit({})
    else void attach(attachment).then(emit)
  })
  recordErrors()
}
