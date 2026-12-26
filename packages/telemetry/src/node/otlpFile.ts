/**
 * The format of the files: JSON Lines, where each line is a `LogsData` of OTLP in JSON. Other tools that follow
 * OpenTelemetry can read them too. That format is still in development, so nothing outside of this module knows it:
 * https://opentelemetry.io/docs/specs/otel/protocol/file-exporter/
 */

type Json = Record<string, unknown>
type Attributes = Array<{ key: string; value: Json }>

interface LogRecord {
  timeUnixNano: string
  eventName: string
  attributes?: Attributes
}

interface ResourceLogs {
  resource: { attributes: Attributes }
  scopeLogs: Array<{ logRecords: LogRecord[] }>
}

export interface LogsData {
  resourceLogs: ResourceLogs[]
}

/** An event as it was read from a file. */
export interface StoredEvent {
  name: string
  /** In milliseconds since 1970. */
  at: number
  fields: Json
}

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null

/** The plain value of an `AnyValue`, which says its type in the name of its only field. */
function toPlain(value: Json): unknown {
  const [[type, content] = []] = Object.entries(value)
  if (type === 'arrayValue') {
    const { values = [] } = content as { values?: Json[] }
    return values.map(toPlain)
  }
  if (type === 'kvlistValue') {
    return toFields((content as { values?: Attributes }).values)
  }
  // JSON has no 64-bit integers, so some writers send them as text.
  return type === 'intValue' ? Number(content) : content
}

const toFields = (attributes: Attributes = []): Json =>
  Object.fromEntries(attributes.map(({ key, value }) => [key, toPlain(value)]))

const areAttributes = (attributes: unknown): attributes is Attributes =>
  Array.isArray(attributes) &&
  attributes.every((each) => isObject(each) && isObject(each['value']))

const isRecord = (record: unknown) =>
  isObject(record) &&
  typeof record['eventName'] === 'string' &&
  typeof record['timeUnixNano'] === 'string' &&
  /^\d{1,20}$/.test(record['timeUnixNano']) &&
  (record['attributes'] === undefined || areAttributes(record['attributes']))

const isResourceLogs = (logs: unknown) =>
  isObject(logs) &&
  isObject(logs['resource']) &&
  areAttributes(logs['resource']['attributes']) &&
  Array.isArray(logs['scopeLogs']) &&
  logs['scopeLogs'].every(
    (scope) =>
      isObject(scope) &&
      Array.isArray(scope['logRecords']) &&
      scope['logRecords'].every(isRecord)
  )

/** Whether something that came from outside has the shape that the rest of this module counts on. */
export const isLogsData = (data: unknown): data is LogsData =>
  isObject(data) &&
  Array.isArray(data['resourceLogs']) &&
  data['resourceLogs'].length > 0 &&
  data['resourceLogs'].every(isResourceLogs)

const factsIn = ({ resource }: ResourceLogs) => toFields(resource.attributes)

/** What is true for the whole session. */
export const factsOf = ({ resourceLogs: [logs] }: LogsData): Json =>
  logs === undefined ? {} : factsIn(logs)

/** The session that all of it belongs to. Undefined if there is none, or more than one. */
export function sessionOf({ resourceLogs }: LogsData): string | undefined {
  const [session, ...others] = new Set(
    resourceLogs.map((logs) => factsIn(logs)['session.id'])
  )
  const isOne = typeof session === 'string' && others.length === 0
  return isOne ? session : undefined
}

export const eventsOf = ({ resourceLogs }: LogsData): StoredEvent[] =>
  resourceLogs
    .flatMap(({ scopeLogs }) => scopeLogs)
    .flatMap(({ logRecords }) => logRecords)
    .map(({ eventName, timeUnixNano, attributes }) => ({
      name: eventName,
      at: Number(BigInt(timeUnixNano) / 1_000_000n),
      fields: toFields(attributes),
    }))

export const toLine = (data: LogsData): string => `${JSON.stringify(data)}\n`

/** All that can be read of a file. A server that is stopped in the middle of a line leaves a damaged one. */
export function readLines(text: string): LogsData[] {
  return text.split('\n').flatMap((line) => {
    try {
      const data: unknown = JSON.parse(line)
      return isLogsData(data) ? [data] : []
    } catch {
      return []
    }
  })
}
