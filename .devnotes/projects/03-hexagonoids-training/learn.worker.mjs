// A training worker that can change a goal: `workerData.change` has other numbers for some of it, see `goals.ts`.
import { workerData } from 'node:worker_threads'

const W = new URL('../../../packages', import.meta.url).href
const { GOALS } = await import(`${W}/hexagonoids-environment/dist/esm/index.js`)
for (const goal of Object.values(GOALS)) Object.assign(goal, workerData.change)
await import(`${W}/hexagonoids-demo/dist/esm/train.worker.js`)
