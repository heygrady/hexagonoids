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

const WORKERS = process.env.CI ? 2 : 4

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
    page = await browser.newPage()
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
    // Avoid oversubscribing CI runners with more workers than cores.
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

/** Waits until the training next to the match is done, up to this generation. */
const trainedTo = async (page: Page, generation: number) => {
  const next = page.locator('.stat', { hasText: 'Next Opponent' })
  await next.getByText(`/ ${generation}`).waitFor()
  await expect.poll(() => page.workers()).toEqual([])
}

describe('the dev server, from a cold start', () => {
  const ctx = useSite(serveSource)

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

  it('starts tic-tac-toe training without a late reload', async () => {
    await ctx.page.addInitScript(() => {
      window.learning = {}
      const Original = window.Worker
      window.Worker = class extends Original {
        constructor(...options: ConstructorParameters<typeof Worker>) {
          super(...options)
          this.addEventListener('message', ({ data }) => {
            const payload =
              data?.payload ?? data?.params ?? data?.args?.[0] ?? data ?? {}
            if (typeof payload.done === 'number') {
              window.learning.tictactoe = payload.done
            }
          })
        }
      }
    })
    await ctx.page.goto(`${ctx.site.url}/experiments/tictactoe/`)
    await expect
      .poll(() => ctx.page.evaluate(() => window.learning.tictactoe ?? 0), {
        timeout: 120_000,
      })
      .toBeGreaterThanOrEqual(1)
    expect(ctx.loads).toBe(1)
    expect(ctx.problems).toEqual([])
  })
})

describe('the production build', () => {
  const ctx = useSite(serveBuild)

  it('trains tic-tac-toe players, and goes on after a reload', async () => {
    await ctx.page.goto(`${ctx.site.url}/experiments/tictactoe/`)
    await trainedTo(ctx.page, 10)
    // A dependency that Vite finds late makes the page load again.
    expect(ctx.loads).toBe(1)

    await ctx.page.reload()
    await trainedTo(ctx.page, 20)
    expect(ctx.problems).toEqual([])
  })

  it('starts fresh over a saved opponent that it cannot read', async () => {
    await ctx.page.goto(`${ctx.site.url}/experiments/tictactoe/`)
    await trainedTo(ctx.page, 10)

    const saved = [
      // What the versions before `EvolutionSession` saved.
      {
        populationData: {
          config: { neat: {} },
          populationOptions: { populationSize: 100 },
          genomeOptions: { hiddenActivation: 'GELU' },
          factoryOptions: { species: [], extinctSpecies: [], nextId: 3 },
        },
        committedSnapshot: { generation: 40, fitness: 0.7 },
        bestSnapshot: { generation: 31, fitness: 0.8, bestOrganismData: {} },
      },
      { checkpoint: { version: 2, algorithm: 'neat', generation: 40 } },
      'damaged',
    ]
    for (const value of saved) {
      await ctx.page.evaluate(async (population) => {
        const open = indexedDB.open('keyval-store')
        await new Promise((resolve) => (open.onsuccess = resolve))
        const write = open.result.transaction('keyval', 'readwrite')
        write
          .objectStore('keyval')
          .put(population, 'tictactoe-population-NEAT-Tanh')
        await new Promise((resolve) => (write.oncomplete = resolve))
        open.result.close()
      }, value)
      await ctx.page.reload()
      await trainedTo(ctx.page, 10)
    }
    expect(ctx.log.join()).toContain('The saved opponent is not used.')
    expect(ctx.problems).toEqual([])
  })

  /** The worlds take turns. With 2 opponents in the arena, these go first. */
  const FIRST = ['pale', 'rust']

  it('trains the pilots of the arena when their ships are away, and goes on after a reload', async () => {
    await ctx.page.addInitScript(() => {
      // Keep arena training fast by using 2 opponents instead of the default 8.
      localStorage.setItem(
        'hexagonoids:settings',
        JSON.stringify({ opponents: 2 })
      )
      window.learning = {}
      window.tried = false
      const Original = window.Worker
      window.Worker = class extends Original {
        constructor(...options: ConstructorParameters<typeof Worker>) {
          super(...options)
          this.addEventListener('message', ({ data }) => {
            const payload =
              data?.payload ?? data?.params ?? data?.args?.[0] ?? data ?? {}
            const { name, generation } = payload
            if (generation !== undefined) {
              window.learning[name] ??= generation.number
              window.tried ||= generation.averages.length > 0
            }
          })
        }
      }
    })
    /** The first generation of each population since the page has loaded. */
    const learning = () => ctx.page.evaluate(() => window.learning)
    const workers = () => appWorkers(ctx.page)

    await ctx.page.goto(ctx.site.url)
    const arena = ctx.page.getByRole('button', { name: 'Arena' })
    await arena.waitFor()
    expect(workers()).toEqual([])
    await arena.click()
    // One has the populations, and the others do the work.
    await expect.poll(() => workers().length).toBeGreaterThan(1)
    expect(await learning()).toEqual({})

    // All ships are away at the start of a game.
    await ctx.page.keyboard.press('Space')
    await expect
      .poll(learning, { timeout: 120_000 })
      .toEqual(Object.fromEntries(FIRST.map((world) => [world, 1])))
    // A champion has come back from its games.
    await expect
      .poll(() => ctx.page.evaluate(() => window.tried), { timeout: 120_000 })
      .toBe(true)

    await ctx.page.keyboard.press('Escape')
    await ctx.page.getByRole('button', { name: 'End game' }).click()
    expect(workers().length).toBeGreaterThan(1)
    // A population is saved when it stops, which leaving does not wait for.
    await ctx.page.waitForTimeout(1000)
    await ctx.page.keyboard.press('Escape')
    await expect.poll(workers).toEqual([])
    expect(ctx.loads).toBe(1)

    // Verify natural rotation sent pale and rust to the end, then put one saved
    // world (`pale`) and one unseen world (`haze`) at the front for the reload check.
    const line = await ctx.page.evaluate(() => {
      const stored = JSON.parse(
        localStorage.getItem('hexagonoids:league') ?? '{}'
      )
      return stored.line as string[]
    })
    expect(line.slice(0, 2)).toEqual(['haze', 'cinder'])
    expect(line.slice(-2)).toEqual(['pale', 'rust'])
    await ctx.page.evaluate(() => {
      const stored = JSON.parse(
        localStorage.getItem('hexagonoids:league') ?? '{}'
      )
      stored.line = [
        'pale',
        'haze',
        ...stored.line.filter((id: string) => id !== 'pale' && id !== 'haze'),
      ]
      localStorage.setItem('hexagonoids:league', JSON.stringify(stored))
    })

    await ctx.page.reload()
    await arena.click()
    // One has the populations, and it learns nothing before a ship is lost.
    await expect.poll(() => workers().length).toBeGreaterThan(1)
    expect(await learning()).toEqual({})
    await ctx.page.keyboard.press('Space')
    await expect
      .poll(
        async () => {
          const all = Object.entries(await learning()).toSorted()
          return Object.fromEntries(all.map(([world, n]) => [world, n > 1]))
        },
        { timeout: 120_000 }
      )
      // `pale` resumed from IndexedDB, while `haze` starts fresh at generation 1.
      .toEqual({
        pale: true,
        haze: false,
      })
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
