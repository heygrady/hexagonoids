import { fork } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { Browser, Page } from 'playwright-core'
import { preview } from 'vite'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vite-plus/test'

import { launchWithWebGpu } from '../../render/browser/launchWithWebGpu'

declare global {
  interface Window {
    /** The populations that the page has heard of. */
    learning: Record<string, number>
    /** Whether a champion has been through its trial games. */
    tried: boolean
  }
}

const app = fileURLToPath(new URL('../../..', import.meta.url))

interface Site {
  url: string
  close: () => Promise<void>
}

/** The dev server without a cache, so that Vite has to find and pre-bundle every dependency. */
async function serveSource(): Promise<Site> {
  const modules = join(app, 'node_modules')
  await mkdir(modules, { recursive: true })
  const cache = await mkdtemp(join(modules, '.vite-cold-'))
  const { NODE_ENV: _, VITEST: __, ...env } = process.env
  const server = fork(
    fileURLToPath(new URL('devServer.mjs', import.meta.url)),
    [cache],
    { env: { ...env, ASTRO_TELEMETRY_DISABLED: '1' }, execArgv: [] }
  )
  const [port] = await once(server, 'message')
  return {
    url: `http://127.0.0.1:${port}`,
    close: async () => {
      server.kill()
      await once(server, 'exit')
      await rm(cache, { recursive: true, force: true })
    },
  }
}

/** The files that `yarn build` made. */
async function serveBuild(): Promise<Site> {
  const server = await preview({
    configFile: false,
    root: app,
    appType: 'mpa',
    preview: { host: '127.0.0.1', port: 4420 },
  })
  const [url = ''] = server.resolvedUrls?.local ?? []
  return { url: url.replace(/\/$/, ''), close: () => server.close() }
}

const WORKERS = 4

let browser: Browser
beforeAll(async () => {
  browser = await launchWithWebGpu()
})
afterAll(() => browser.close())

/** Opens a fresh page for a test site, recording loads and console/page errors. */
function useSite(serve: () => Promise<Site>) {
  let site: Site
  let page: Page
  let problems: string[]
  let log: string[]
  let loads: number

  beforeEach(async () => {
    site = await serve()
    // Small viewport so software WebGPU (SwiftShader) does not starve training workers on CI.
    page = await browser.newPage({ viewport: { width: 320, height: 200 } })
    page.setDefaultTimeout(120_000)
    problems = []
    log = []
    loads = 0
    page.on('load', () => loads++)
    page.on('requestfailed', (request) => problems.push(request.url()))
    page.on('pageerror', (error) => problems.push(String(error)))
    page.on('console', (message) => {
      log.push(message.text())
      if (message.type() === 'error') problems.push(message.text())
    })
    // Give population workers 2 threads (floor(4 / 2)) to match 2-core CI runners.
    await page.addInitScript((count) => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: count })
    }, WORKERS)
  })
  afterEach(async () => {
    await page.close()
    await site.close()
  })

  return {
    get site() {
      return site
    },
    get page() {
      return page
    },
    get problems() {
      return problems
    },
    get log() {
      return log
    },
    get loads() {
      return loads
    },
  }
}

/** The sound has a worker too, which the page makes from a text. */
const appWorkers = (page: Page) =>
  page.workers().filter((worker) => !worker.url().startsWith('blob:'))

describe.each([
  ['the dev server, from a cold start', serveSource],
  ['the production build', serveBuild],
])('%s', (_name, serve) => {
  const ctx = useSite(serve)

  it('starts the arena and training workers without a late reload', async () => {
    await ctx.page.goto(ctx.site.url)
    const arena = ctx.page.getByRole('button', { name: 'Arena' })
    await arena.waitFor()
    expect(appWorkers(ctx.page)).toEqual([])
    await arena.click()
    await expect.poll(() => appWorkers(ctx.page).length).toBeGreaterThan(1)
    await ctx.page.keyboard.press('Escape')
    await expect.poll(() => appWorkers(ctx.page)).toEqual([])
    // A dependency that Vite finds late makes the page load again.
    expect(ctx.loads).toBe(1)
    expect(ctx.problems).toEqual([])
  })

  it('loads tic-tac-toe and boots its workers without a late reload', async () => {
    await ctx.page.goto(`${ctx.site.url}/experiments/tictactoe/`)
    await expect.poll(() => appWorkers(ctx.page).length).toBeGreaterThan(0)
    expect(ctx.loads).toBe(1)
    expect(ctx.problems).toEqual([])
  })
})

describe('the files of the production build', () => {
  it('have no code of the page in a worker', async () => {
    const folder = join(app, 'dist/_astro')
    const maps = (await readdir(folder)).filter((name) =>
      /^(train|population)\.worker.*\.js\.map$/.test(name)
    )
    expect(maps).toHaveLength(3)

    for (const name of maps) {
      const { sources }: { sources: string[] } = JSON.parse(
        await readFile(join(folder, name), 'utf8')
      )
      const page = sources.filter((source) =>
        /\/apps\/|\/src\/components\/|solid/.test(source)
      )
      expect(page.length).toBeGreaterThan(0)
      for (const source of page) {
        expect(source).toMatch(
          /\/((train|population)\.worker|savedPopulations|trial|colonies|populations)\.ts$/
        )
      }
    }
  })
})
