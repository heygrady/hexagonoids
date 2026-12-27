// Shared by the scripts here: a small web server, a browser that has WebGPU, and how a game starts.
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

import { chromium } from 'playwright-core'

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
}

/** Serve a folder, compressed as a real host would do it. */
export async function serve(site) {
  const folder = resolve(site)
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
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: () => server.close(),
  }
}

/** Chromium with the graphics card of a Mac. Another system needs another flag than the last one. */
export const launch = () =>
  chromium.launch({ args: ['--enable-unsafe-webgpu', '--use-angle=metal'] })

const { GAME = 'alone', MUSIC } = process.env

/** What the scripts can play. A page is ready when it shows `ready`. There is music with `MUSIC=1`. */
const GAMES = {
  /** Without opponents. */
  alone: {
    path: 'mode/play',
    ready: '.game-menu-screen',
    settings: { sound: false, music: MUSIC === '1', opponents: 0 },
  },
  /** With 10 opponents. */
  arena: {
    path: 'mode/play',
    ready: '.game-menu-screen',
    settings: { sound: false, music: MUSIC === '1', opponents: 10 },
  },
  /** It has to train its first agent. Until then no time passes in the game. */
  observe: { path: 'mode/observe', ready: '.observe-running' },
}

/** The game to play, from the setting `GAME`. */
export const game = GAMES[GAME]
if (game === undefined) {
  throw new Error(`GAME is one of ${Object.keys(GAMES).join(', ')}`)
}

const clockFile = fileURLToPath(new URL('pageClock.js', import.meta.url))

/** Open the game's page on a site. `before` runs in the page before anything else does. */
export async function open(browser, site, before) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
  })
  const page = await context.newPage()
  const messages = []
  page.on('console', (message) => messages.push(message.text()))
  page.on('pageerror', (error) => messages.push(`ERROR ${error.message}`))
  await page.addInitScript({ path: clockFile })
  await page.addInitScript(
    ([name, settings]) => {
      window.game = name
      if (settings === undefined) return
      localStorage.setItem('hexagonoids:settings', JSON.stringify(settings))
    },
    [GAME, game.settings]
  )
  if (before) await page.addInitScript(before)
  await page.goto(`${site}/${game.path}`)
  return { context, page, messages }
}

/** Let the page load and make its shaders. Frames pass, but no time does. */
export async function settle(page) {
  await page.evaluate(async (ready) => {
    const frame = async () => {
      window.clock.step(0)
      await new Promise((resolve) => setTimeout(resolve, 25))
    }
    for (let i = 0; document.querySelector(ready) === null; i++) {
      if (i > 4000) throw new Error('The game did not start')
      await frame()
    }
    for (let i = 0; i < 40; i++) await frame()
  }, game.ready)
}
