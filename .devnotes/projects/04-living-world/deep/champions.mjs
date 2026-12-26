// What `train.mjs` wrote about a run, the oldest first.
import { existsSync, readFileSync } from 'node:fs'

export const championsOf = (run) => {
  const file = new URL(`../out/${run}.jsonl`, import.meta.url)
  if (!existsSync(file)) return []
  return readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line))
}
