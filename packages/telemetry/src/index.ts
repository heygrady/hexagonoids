/** An event that an app can record: its name, and in the type what it holds. */
export interface EventType<Fields extends object> {
  readonly name: string
  /** Only for the types. It is never set. */
  readonly fields?: Fields
}

/**
 * Names an event. Its fields are plain data: text, numbers, booleans, and lists or objects of those. Start the name with the
 * name of the app, such as `shop.order`.
 */
// A bundler drops an event that nothing records.
/* @__NO_SIDE_EFFECTS__ */
export function defineEvent<Fields extends object>(
  name: string
): EventType<Fields> {
  return { name }
}

/** One event that has happened. */
export interface RecordedEvent {
  name: string
  /** In milliseconds since 1970. */
  at: number
  fields: object
  /** Something large that belongs to it. It is kept in a file of its own. */
  attachment?: unknown
}

export type Sink = (event: RecordedEvent) => void

let sink: Sink | undefined

/** Says where the events of this page or worker go. Until then, and after `undefined`, they go nowhere. */
export function setSink(next: Sink | undefined): void {
  sink = next
}

function pass(event: RecordedEvent) {
  try {
    sink?.(event)
  } catch {
    // Nothing that is recorded is worth a fault in the app.
  }
}

/** Records that something has just happened. It never throws and never waits. */
export function record<Fields extends object>(
  { name }: EventType<Fields>,
  fields: NoInfer<Fields>,
  attachment?: unknown
): void {
  if (sink === undefined) return
  const event = { name, at: Date.now(), fields }
  pass(attachment === undefined ? event : { ...event, attachment })
}

let workers: BroadcastChannel | undefined

/** The `name` for each worker that this page starts. What such a worker records arrives here. */
export function workerName(): string {
  if (workers === undefined) {
    workers = new BroadcastChannel(`telemetry:${crypto.randomUUID()}`)
    workers.onmessage = ({ data }: MessageEvent<RecordedEvent>) => pass(data)
  }
  return workers.name
}

/** Call this once in a worker that has its name from `workerName`. */
export function recordToPage(): void {
  const { name = '' } = globalThis as { name?: string }
  if (!name.startsWith('telemetry:')) return
  const page = new BroadcastChannel(name)
  setSink((event) => page.postMessage(event))
}
