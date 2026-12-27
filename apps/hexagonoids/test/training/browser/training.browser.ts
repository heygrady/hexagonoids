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

let browser: Browser
beforeAll(async () => {
  browser = await launchWithWebGpu()
})
afterAll(() => browser.close())

describe.each([
  ['the dev server, from a cold start', serveSource],
  ['the production build', serveBuild],
])('%s', (_name, serve) => {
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
    // A few workers are enough here, whatever the machine has.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 5 })
    })
  })
  afterEach(async () => {
    await page.close()
    await site.close()
  })

  /** Waits until the training next to the match is done, up to this generation. */
  const trainedTo = async (generation: number) => {
    const next = page.locator('.stat', { hasText: 'Next Opponent' })
    await next.getByText(`/ ${generation}`).waitFor()
    await expect.poll(() => page.workers()).toEqual([])
  }

  it('trains tic-tac-toe players, and goes on after a reload', async () => {
    await page.goto(`${site.url}/experiments/tictactoe/`)
    await trainedTo(10)
    // A dependency that Vite finds late makes the page load again.
    expect(loads).toBe(1)

    await page.reload()
    await trainedTo(20)
    expect(problems).toEqual([])
  })

  it('starts fresh over a saved opponent that it cannot read', async () => {
    await page.goto(`${site.url}/experiments/tictactoe/`)
    await trainedTo(10)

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
      await page.evaluate(async (population) => {
        const open = indexedDB.open('keyval-store')
        await new Promise((resolve) => (open.onsuccess = resolve))
        const write = open.result.transaction('keyval', 'readwrite')
        write
          .objectStore('keyval')
          .put(population, 'tictactoe-population-NEAT-Tanh')
        await new Promise((resolve) => (write.oncomplete = resolve))
        open.result.close()
      }, value)
      await page.reload()
      await trainedTo(10)
    }
    expect(log.join()).toContain('The saved opponent is not used.')
    expect(problems).toEqual([])
  })

  /** The worlds take turns. With the 8 opponents that a player has at first, these go first. */
  const FIRST = [
    'amber',
    'brim',
    'cinder',
    'halo',
    'haze',
    'magnus',
    'pale',
    'rust',
  ]

  it('trains the pilots of the arena when their ships are away, and goes on after a reload', async () => {
    await page.addInitScript(() => {
      window.learning = {}
      window.tried = false
      const Original = window.Worker
      window.Worker = class extends Original {
        constructor(...options: ConstructorParameters<typeof Worker>) {
          super(...options)
          this.addEventListener('message', ({ data }) => {
            const { name, generation } = data.payload ?? {}
            if (generation !== undefined) {
              window.learning[name] ??= generation.number
              window.tried ||= generation.averages.length > 0
            }
          })
        }
      }
    })
    /** The first generation of each population since the page has loaded. */
    const learning = () => page.evaluate(() => window.learning)
    // The sound has a worker too, which the page makes from a text.
    const workers = () =>
      page.workers().filter((worker) => !worker.url().startsWith('blob:'))

    await page.goto(site.url)
    const arena = page.getByRole('button', { name: 'Arena' })
    await arena.waitFor()
    expect(workers()).toEqual([])
    await arena.click()
    // One has the populations, and the others do the work. On a cold Vite dev server,
    // starting population.worker.ts for the first time can trigger dependency optimization
    // and reload the page back to the title screen — re-click Arena if that happens.
    await expect
      .poll(
        async () => {
          if (workers().length > 1) return workers().length
          if (await arena.isVisible().catch(() => false)) {
            await arena.click().catch(() => {})
          }
          return workers().length
        },
        { timeout: 30_000 }
      )
      .toBeGreaterThan(1)
    const loadsAtStart = loads
    expect(await learning()).toEqual({})

    // All ships are away at the start of a game.
    await page.keyboard.press('Space')
    await expect
      .poll(learning, { timeout: 120_000 })
      .toEqual(Object.fromEntries(FIRST.map((world) => [world, 1])))
    // A champion has come back from its games. The screen waits until those of all eight worlds have, which takes a slow computer minutes.
    await expect
      .poll(() => page.evaluate(() => window.tried), { timeout: 120_000 })
      .toBe(true)

    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'End game' }).click()
    expect(workers().length).toBeGreaterThan(1)
    // A population is saved when it stops, which leaving does not wait for.
    await page.waitForTimeout(1000)
    await page.keyboard.press('Escape')
    await expect.poll(workers).toEqual([])
    expect(loads).toBe(loadsAtStart)

    await page.reload()
    await arena.click()
    // One has the populations, and it learns nothing before a ship is lost.
    await expect.poll(() => workers().length).toBeGreaterThan(1)
    expect(await learning()).toEqual({})
    await page.keyboard.press('Space')
    await expect
      .poll(
        async () => {
          const all = Object.entries(await learning()).toSorted()
          return Object.fromEntries(all.map(([world, n]) => [world, n > 1]))
        },
        { timeout: 120_000 }
      )
      // The two that stayed at home the last time go first now, and they are new.
      .toEqual({
        cinder: true,
        brim: true,
        haze: true,
        magnus: true,
        pale: true,
        rust: true,
        deep: false,
        ultima: false,
      })
    expect(problems).toEqual([])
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
