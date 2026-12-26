import { randomBytes } from 'node:crypto'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'

import {
  eventsOf,
  factsOf,
  type LogsData,
  readLines,
  sessionOf,
  type StoredEvent,
} from './otlpFile.js'

const MB = 1024 * 1024

export interface StoreLimits {
  /** Bytes of the file that is written to. When it is larger, it is compressed and another one begins. */
  open: number
  /** Bytes of all files of one session. */
  session: number
  /** Bytes of the folder. */
  all: number
  days: number
  /** A session that nobody wrote to for so many minutes is over, and all of it is compressed. */
  idleMinutes: number
}

export const STORE_LIMITS: StoreLimits = {
  open: MB,
  session: 5 * MB,
  all: 50 * MB,
  days: 14,
  idleMinutes: 10,
}

/** What a session has left in the folder. */
export interface StoredSession {
  session: string
  /** The name that its files begin with, which is the time of its first event. */
  name: string
  facts: Record<string, unknown>
  /** On the disk. */
  bytes: number
  /** In the order in which they happened. */
  events: StoredEvent[]
}

/** The files of one session: `<name>.jsonl`, then `<name>.1.jsonl.gz`, and `<name>.2.json` for an attachment. */
interface FileGroup {
  name: string
  /** The one that is written to. */
  open?: string
  /** All that hold events. */
  logs: string[]
  paths: string[]
  bytes: number
  /** When somebody last wrote to one of them. */
  mtimeMs: number
  /** The highest number so far. */
  last: number
}

const FILE =
  /^(\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}-[0-9a-f]{6})(?:\.(\d+))?\.(jsonl|jsonl\.gz|json)$/

/** The files that this module made, by session, the oldest first. Anything else in the folder is left alone. */
function groupsIn(folder: string): FileGroup[] {
  if (!existsSync(folder)) return []
  const groups = new Map<string, FileGroup>()
  for (const file of readdirSync(folder)) {
    const [, name, number = '0', type] = FILE.exec(file) ?? []
    if (name === undefined) continue
    const path = join(folder, file)
    const stats = statSync(path, { throwIfNoEntry: false })
    // Another receiver has just compressed or deleted it.
    if (stats === undefined) continue
    const group = groups.get(name) ?? {
      name,
      logs: [],
      paths: [],
      bytes: 0,
      mtimeMs: 0,
      last: 0,
    }
    groups.set(name, group)
    group.paths.push(path)
    if (type !== 'json') group.logs.push(path)
    if (type === 'jsonl') group.open = path
    group.bytes += stats.size
    group.mtimeMs = Math.max(group.mtimeMs, stats.mtimeMs)
    group.last = Math.max(group.last, Number(number))
  }
  return [...groups.values()].toSorted((a, b) => (a.name < b.name ? -1 : 1))
}

/** What can be read of a file. A damaged one says nothing. */
function readLog(path: string): LogsData[] {
  try {
    const bytes = readFileSync(path)
    const isCompressed = path.endsWith('.gz')
    return readLines((isCompressed ? gunzipSync(bytes) : bytes).toString())
  } catch {
    return []
  }
}

/** All sessions of a folder, the oldest first. */
export function readSessions(folder: string): StoredSession[] {
  const sessions = new Map<string, StoredSession>()
  for (const { name, logs, bytes } of groupsIn(folder)) {
    const lines = logs.flatMap(readLog)
    const [first] = lines
    const id = first && sessionOf(first)
    if (first === undefined || id === undefined) continue
    const events = lines.flatMap(eventsOf)
    // A session can have two groups: it stood still for long, and the server started again.
    const known = sessions.get(id)
    sessions.set(id, {
      session: id,
      name: known?.name ?? name,
      facts: factsOf(first),
      bytes: bytes + (known?.bytes ?? 0),
      events: [...(known?.events ?? []), ...events],
    })
  }
  for (const { events } of sessions.values()) {
    events.sort((a, b) => a.at - b.at)
  }
  return [...sessions.values()]
}

export interface Store {
  /** Adds a line to what a session has. */
  append: (session: string, line: string) => void
  /** Keeps something in a file of its own next to that, and gives its name. Undefined when the session is full. */
  attach: (session: string, content: string) => string | undefined
  /** Compresses what is finished, and deletes what is too old or too much. */
  tidy: () => void
}

/** Writes the files of each session, and keeps the folder small. */
export function openStore(
  folder: string,
  {
    limits = STORE_LIMITS,
    now = Date.now,
  }: { limits?: StoreLimits; now?: () => number } = {}
): Store {
  /** The name of the files of each session that has sent something here. */
  const names = new Map<string, string>()

  const compress = ({ name, open, last, mtimeMs }: FileGroup) => {
    if (open === undefined) return
    const path = join(folder, `${name}.${last + 1}.jsonl.gz`)
    writeFileSync(`${path}.part`, gzipSync(readFileSync(open)))
    // Its age counts from the last event.
    utimesSync(`${path}.part`, mtimeMs / 1000, mtimeMs / 1000)
    renameSync(`${path}.part`, path)
    rmSync(open)
  }
  const remove = ({ paths }: FileGroup) => {
    for (const path of paths) rmSync(path, { force: true })
  }

  const tidy = () => {
    const age = ({ mtimeMs }: FileGroup) => now() - mtimeMs
    const isOver = (group: FileGroup) =>
      age(group) > limits.idleMinutes * 60_000
    for (const group of groupsIn(folder)) {
      if (age(group) > limits.days * 86_400_000) remove(group)
      else if (isOver(group)) compress(group)
    }
    const groups = groupsIn(folder)
    let all = groups.reduce((sum, { bytes }) => sum + bytes, 0)
    for (const group of groups) {
      if (all <= limits.all) break
      if (!isOver(group)) continue
      remove(group)
      all -= group.bytes
    }
  }

  /** The name of a session's files. Nothing in it comes from outside. */
  const nameOf = (session: string) => {
    const known = names.get(session)
    if (known !== undefined) return known
    tidy()
    if (mkdirSync(folder, { recursive: true }) !== undefined) {
      // An older branch of the repository may not know this folder.
      writeFileSync(join(folder, '.gitignore'), '*\n')
    }
    // The server has started again while the page went on.
    const old = groupsIn(folder).find(({ open }) => {
      const [first] = open === undefined ? [] : readLog(open)
      return first !== undefined && sessionOf(first) === session
    })
    const time = new Date(now()).toISOString().slice(0, 23)
    const name =
      old?.name ??
      `${time.replaceAll(/[:.]/g, '-')}-${randomBytes(3).toString('hex')}`
    names.set(session, name)
    return name
  }

  /** The files that a session has, if this much more still fits. What does not fit is left out. */
  const roomFor = (session: string, content: string) => {
    const name = nameOf(session)
    const group = groupsIn(folder).find((each) => each.name === name)
    const { bytes = 0, last = 0 } = group ?? {}
    const isFull = bytes + Buffer.byteLength(content) > limits.session
    return isFull ? undefined : { name, last }
  }

  return {
    append: (session, line) => {
      const room = roomFor(session, line)
      if (room === undefined) return
      const path = join(folder, `${room.name}.jsonl`)
      appendFileSync(path, line)
      if (statSync(path).size <= limits.open) return
      const group = groupsIn(folder).find(({ open }) => open === path)
      if (group !== undefined) compress(group)
    },
    attach: (session, content) => {
      const room = roomFor(session, content)
      if (room === undefined) return undefined
      const file = `${room.name}.${room.last + 1}.json`
      writeFileSync(join(folder, file), content)
      return file
    },
    tidy,
  }
}
