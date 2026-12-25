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
    await trainedTo(11)
    // A dependency that Vite finds late makes the page load again.
    expect(loads).toBe(1)

    await page.reload()
    await trainedTo(21)
    expect(problems).toEqual([])
  })

  it('starts fresh over a saved opponent that it cannot read', async () => {
    await page.goto(`${site.url}/experiments/tictactoe/`)
    await trainedTo(11)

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
          .put(population, 'tictactoe-population-NEAT-GELU')
        await new Promise((resolve) => (write.oncomplete = resolve))
        open.result.close()
      }, value)
      await page.reload()
      await trainedTo(11)
    }
    expect(log.join()).toContain('The saved opponent is not used.')
    expect(problems).toEqual([])
  })

  it('trains agents beside the game that they play', async () => {
    await page.goto(`${site.url}/mode/observe/?iterations=2`)
    await expect
      .poll(() => log.join('\n'), { timeout: 120_000 })
      .toContain('[OBSERVE] switch generation=')
    await expect.poll(() => page.workers()).toEqual([])

    expect(log.join('\n')).not.toContain('training error')
    expect(loads).toBe(1)
    expect(problems).toEqual([])
  })
})

describe('the files of the production build', () => {
  it('have no code of the page in a worker', async () => {
    const folder = join(app, 'dist/_astro')
    const maps = (await readdir(folder)).filter((name) =>
      /^train\.worker.*\.js\.map$/.test(name)
    )
    expect(maps).toHaveLength(2)

    for (const name of maps) {
      const { sources }: { sources: string[] } = JSON.parse(
        await readFile(join(folder, name), 'utf8')
      )
      const page = sources.filter((source) =>
        /\/apps\/|\/src\/components\/|solid/.test(source)
      )
      expect(page).toEqual([expect.stringMatching(/\/train\.worker\.ts$/)])
    }
  })

  it('leave the scenarios for training out of the home page', async () => {
    const site = await serveBuild()
    const page = await browser.newPage()
    const requests: string[] = []
    page.on('request', (request) => requests.push(request.url()))
    await page.goto(site.url, { waitUntil: 'networkidle' })
    await page.close()
    await site.close()

    expect(requests.join()).toContain('HexagonoidsCanvas')
    expect(requests.join()).not.toContain('scenarioBank')
  })
})
