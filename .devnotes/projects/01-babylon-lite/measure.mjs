// Measures pages that show the game: what they download, when the first picture is there, and what a
// frame costs. The pages take turns, because the machine may be busy with other work.
//
//   node measure.mjs <runs> <folder> <page> [<folder> <page> ...]
//
// A folder holds a built site, and a page is `mode/play` or `mode/observe`. With LOAD_ONLY=1 only the download and
// the first picture are measured, and with PLAY_ONLY=1 only the frames. With GAME=arena the game has 10 opponents.
// See browser.mjs for the settings.
/* oxlint-disable unbound-method -- it wraps the browser's own methods to count calls */
import { basename, dirname } from 'node:path'

import { isReady, launch, open, serve, settle } from './browser.mjs'

const [runs, ...places] = process.argv.slice(2)
const loadOnly = process.env.LOAD_ONLY === '1'
const playOnly = process.env.PLAY_ONLY === '1'
const { GAME: game = 'play' } = process.env
const WARM_UP = 300
const FRAMES = 900

const servers = []
const pages = []
for (let i = 0; i < places.length; i += 2) {
  const [folder, path] = places.slice(i, i + 2)
  const server = await serve(folder)
  servers.push(server)
  const name = `${basename(dirname(folder))}/${basename(folder)} ${path}`
  pages.push({ name, url: `${server.url}/${path}` })
}
const results = Object.fromEntries(pages.map(({ name }) => [name, {}]))
const note = ({ name: page }, values) => {
  for (const [name, value] of Object.entries(values)) {
    results[page][name] ??= []
    results[page][name].push(value)
  }
}
const browser = await launch()
try {
  for (let run = 0; run < Number(runs); run++) {
    for (const page of run % 2 ? pages.toReversed() : pages) {
      if (!playOnly) note(page, await load(page.url))
      if (!loadOnly) {
        note(page, await play(page.url))
        if (run === 0 && !playOnly) note(page, await count(page.url))
      }
    }
  }
} finally {
  await browser.close()
  for (const server of servers) server.close()
}
for (const [page, values] of Object.entries(results)) {
  console.log(`\n${page}`)
  for (const [name, list] of Object.entries(values)) {
    const sorted = list.toSorted((a, b) => a - b)
    const show = (value) => Number(value.toFixed(2)).toString()
    const middle = show(sorted[Math.floor(sorted.length / 2)])
    const range = `${show(sorted[0])} to ${show(sorted.at(-1))}`
    console.log(`  ${name}: ${middle}${sorted.length > 1 ? ` (${range})` : ''}`)
  }
}

/** A cold load, with the real clock: bytes, and the time until something is drawn. */
async function load(url) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
  })
  const page = await context.newPage()
  const client = await context.newCDPSession(page)
  await client.send('Network.enable')
  await client.send('Performance.enable', { timeDomain: 'threadTicks' })
  const scripts = new Map()
  client.on('Network.responseReceived', ({ requestId, response }) => {
    if (response.mimeType.includes('javascript')) {
      scripts.set(requestId, { raw: 0, packed: 0 })
    }
  })
  client.on('Network.dataReceived', ({ requestId, dataLength }) => {
    const script = scripts.get(requestId)
    if (script) script.raw += dataLength
  })
  client.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => {
    const script = scripts.get(requestId)
    if (script) script.packed = encodedDataLength
  })
  await page.addInitScript(() => {
    for (const type of [GPURenderPassEncoder, GPURenderBundleEncoder]) {
      for (const name of ['draw', 'drawIndexed', 'drawIndexedIndirect']) {
        const original = type.prototype[name]
        type.prototype[name] = function (...args) {
          window.firstDraw ??= performance.now()
          return original.apply(this, args)
        }
      }
    }
  })
  await page.goto(url)
  await page.waitForFunction(() => window.firstDraw, null, {
    timeout: 60_000,
    polling: 50,
  })
  const atFirst = [...scripts.values()].length
  const cpu = await metrics(client)
  const first = await page.evaluate(() => window.firstDraw)
  await page.waitForTimeout(2500)
  const all = [...scripts.values()]
  const sum = (name) => all.reduce((total, item) => total + item[name], 0)
  await context.close()
  return {
    'JavaScript, kB': sum('raw') / 1000,
    'JavaScript over the network, kB gzip': sum('packed') / 1000,
    'script files before the first draw': atFirst,
    'script files': all.length,
    'first draw, ms after opening': first,
    'processor time until the first draw, ms': cpu.TaskDuration * 1000,
  }
}

async function metrics(client) {
  const { metrics: list } = await client.send('Performance.getMetrics')
  return Object.fromEntries(list.map(({ name, value }) => [name, value]))
}

/** The same scripted game on both pages: processor time a frame, and memory. */
async function play(url) {
  const { context, page } = await open(browser, url, {
    game,
  })
  const client = await context.newCDPSession(page)
  await client.send('Performance.enable', { timeDomain: 'threadTicks' })
  await settle(page, isReady)
  await page.evaluate((n) => window.clock.play(n, 1000 / 60), WARM_UP)
  const heap = async () => {
    await client.send('HeapProfiler.collectGarbage')
    return (await metrics(client)).JSHeapUsedSize
  }
  const heapBefore = await heap()
  const atStart = await metrics(client)
  const steps = await page.evaluate(async (n) => {
    const list = []
    await window.clock.play(n, 1000 / 60, (time) => list.push(time))
    return list.sort((a, b) => a - b)
  }, FRAMES)
  const after = await metrics(client)
  const heapAfterPlay = after.JSHeapUsedSize
  const kept = await heap()
  await context.close()
  const each = (name) => ((after[name] - atStart[name]) / FRAMES) * 1000
  return {
    'page thread, processor ms a frame': each('TaskDuration'),
    'one frame of the game, middle ms': steps[Math.floor(FRAMES * 0.5)],
    'one frame of the game, slowest 1 in 100 ms':
      steps[Math.floor(FRAMES * 0.99)],
    'memory in use after a clean-up, MB': kept / 1e6,
    'memory made and dropped, kB a frame (at least)': Math.max(
      0,
      (heapAfterPlay - heapBefore) / FRAMES / 1000
    ),
  }
}

/** Counts what goes to the graphics card. Kept apart, since counting costs time. */
async function count(url) {
  const { context, page } = await open(browser, url, {
    game,
    before: () => {
      const totals = { draws: 0, writes: 0, bytes: 0, buffers: 0, pipelines: 0 }
      window.totals = totals
      const live = new Map()
      window.held = () => [...live.values()].reduce((a, b) => a + b, 0)
      const wrap = (type, name, before) => {
        const original = type.prototype[name]
        type.prototype[name] = function (...args) {
          before.call(this, ...args)
          return original.apply(this, args)
        }
      }
      const inBundle = new WeakMap()
      for (const name of [
        'draw',
        'drawIndexed',
        'drawIndexedIndirect',
        'drawIndirect',
      ]) {
        wrap(GPURenderPassEncoder, name, () => totals.draws++)
        wrap(GPURenderBundleEncoder, name, function () {
          inBundle.set(this, (inBundle.get(this) ?? 0) + 1)
        })
      }
      const finish = GPURenderBundleEncoder.prototype.finish
      GPURenderBundleEncoder.prototype.finish = function (...args) {
        const bundle = finish.apply(this, args)
        inBundle.set(bundle, inBundle.get(this) ?? 0)
        return bundle
      }
      wrap(GPURenderPassEncoder, 'executeBundles', (bundles) => {
        for (const bundle of bundles) totals.draws += inBundle.get(bundle) ?? 0
      })
      wrap(GPUQueue, 'writeBuffer', (_buffer, _at, data, _from, size) => {
        totals.writes++
        totals.bytes += size ?? data.byteLength
      })
      for (const name of [
        'createRenderPipeline',
        'createRenderPipelineAsync',
      ]) {
        wrap(GPUDevice, name, () => totals.pipelines++)
      }
      const createBuffer = GPUDevice.prototype.createBuffer
      GPUDevice.prototype.createBuffer = function (options) {
        totals.buffers++
        const buffer = createBuffer.call(this, options)
        live.set(buffer, options.size)
        return buffer
      }
      wrap(GPUBuffer, 'destroy', function () {
        live.delete(this)
      })
    },
  })
  await settle(page, isReady)
  await page.evaluate((n) => window.clock.play(n, 1000 / 60), WARM_UP)
  const read = () =>
    page.evaluate(() => ({ ...window.totals, held: window.held() }))
  const before = await read()
  await page.evaluate((n) => window.clock.play(n, 1000 / 60), FRAMES)
  const after = await read()
  await context.close()
  const each = (name) => (after[name] - before[name]) / FRAMES
  return {
    'draw calls a frame': each('draws'),
    'writes to the graphics card a frame': each('writes'),
    'kB written a frame': each('bytes') / 1000,
    'graphics buffers made a second': each('buffers') * 60,
    'pipelines made': after.pipelines,
    'graphics buffers held, kB': after.held / 1000,
  }
}
