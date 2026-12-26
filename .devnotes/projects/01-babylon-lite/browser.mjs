// Shared by the scripts here: a small web server, and a browser that has WebGPU.
//
// Set PLAYWRIGHT_CORE to a folder that has playwright-core, and CHROMIUM to the browser to start.
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { extname, join, normalize } from 'node:path'
import { gzipSync } from 'node:zlib'

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
}

/** Serve a folder, compressed as a real host would do it. */
export async function serve(folder) {
  const packed = new Map()
  const server = createServer((request, response) => {
    const path = normalize(new URL(request.url, 'http://x').pathname)
    let file = join(folder, path)
    if (existsSync(file) && statSync(file).isDirectory()) {
      file = join(file, 'index.html')
    }
    if (!file.startsWith(folder) || !existsSync(file)) {
      response.writeHead(404).end()
      return
    }
    const type = TYPES[extname(file)]
    if (type === undefined) {
      response.writeHead(200)
      createReadStream(file).pipe(response)
      return
    }
    if (!packed.has(file)) packed.set(file, gzipSync(readFileSync(file)))
    response.writeHead(200, {
      'content-type': type,
      'content-encoding': 'gzip',
      'cache-control': 'no-store',
    })
    response.end(packed.get(file))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: () => server.close(),
  }
}

export async function launch() {
  const { PLAYWRIGHT_CORE, CHROMIUM } = process.env
  if (!PLAYWRIGHT_CORE || !CHROMIUM) {
    throw new Error('Set PLAYWRIGHT_CORE and CHROMIUM')
  }
  const { chromium } = createRequire(join(PLAYWRIGHT_CORE, 'package.json'))(
    PLAYWRIGHT_CORE
  )
  return chromium.launch({
    executablePath: CHROMIUM,
    headless: true,
    args: ['--enable-unsafe-webgpu', '--use-angle=metal'],
  })
}

/**
 * What to play: `play`, `arena` with 10 opponents, or `observe`. Runs in the page before anything else.
 */
const chooseGame = (game) => ({
  content: `window.game = ${JSON.stringify(game)}
    if (window.game === 'arena') localStorage.setItem(
      'hexagonoids:settings', JSON.stringify({ sound: false, opponents: 10 }))`,
})

/** Whether a page shows what it has to show before the game can go on. For `settle`. */
export const isReady = () => {
  // Observe mode has to train its first agent. Until then no time passes.
  if (window.game === 'observe')
    return document.querySelector('.observe-running')
  return window.dump
    ? window.dump()
    : document.querySelector('.game-menu-screen')
}

export const clockFile = new URL('./page-clock.js', import.meta.url).pathname

/** Open a page and wait until the game draws. */
export async function open(browser, url, options = {}) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: options.scale ?? 1,
  })
  const page = await context.newPage()
  const messages = []
  page.on('console', (message) => messages.push(message.text()))
  page.on('pageerror', (error) => messages.push(`ERROR ${error.message}`))
  await page.addInitScript({ path: clockFile })
  await page.addInitScript(chooseGame(options.game ?? 'play'))
  if (options.before) await page.addInitScript(options.before)
  await page.goto(url)
  return { context, page, messages }
}

/** Let the page load and make its shaders. Frames pass, but no time does. */
export async function settle(page, ready) {
  await page.evaluate(async (source) => {
    // oxlint-disable-next-line no-implied-eval -- the page gets the function as text
    const isReady = new Function(`return (${source})()`)
    const frame = async () => {
      window.clock.step(0)
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
    for (let i = 0; !isReady(); i++) {
      if (i > 4000) throw new Error('The game did not start')
      await frame()
    }
    for (let i = 0; i < 40; i++) await frame()
  }, ready.toString())
}
