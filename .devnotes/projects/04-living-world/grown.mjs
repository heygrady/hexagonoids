// What `grow.mjs` kept: the champion of each generation, and how long the generation takes with so many workers.
import { readFileSync } from 'node:fs'

const read = new Map()

/** A slice of a sorted list: 0.2 is the value that a fifth of them are under. */
const quantile = (list, q) =>
  [...list].sort((a, b) => a - b)[Math.floor(q * list.length)]

/** When the last network is done, if each worker takes the next one as soon as it is free. */
function makespan(times, workers) {
  const free = Array(workers).fill(0)
  for (const time of times) {
    free.sort((a, b) => a - b)
    free[0] += time
  }
  return Math.max(...free)
}

export function grown(goal, seed) {
  const name = `${goal}-${seed}`
  if (!read.has(name)) {
    const text = readFileSync(
      new URL(`out/grow/${name}.jsonl`, import.meta.url),
      'utf8'
    )
    const rows = text
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line))
    // The computer was busy, so some flights took far longer than others that were as long. One on a free, fast core
    // says what a step costs.
    const step = quantile(
      rows.flatMap(({ networks }) =>
        networks.map(({ ticks, cpu }) => cpu / ticks)
      ),
      0.2
    )
    read.set(name, {
      step,
      generations: rows.map(({ champion, networks, breeding }) => ({
        champion,
        ticks: networks.reduce((sum, { ticks }) => sum + ticks, 0),
        /** Milliseconds, with nothing else to do for the workers. */
        time: (workers) =>
          breeding +
          makespan(
            networks.map(({ ticks }) => ticks * step),
            workers
          ),
      })),
    })
  }
  return read.get(name)
}
