import { fileURLToPath } from 'node:url'

import type { WorldId } from '@heygrady/hexagonoids-engine'
import type { Browser, Page } from 'playwright-core'
import { build } from 'vite'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vite-plus/test'

import { ADDRESS, launchWithWebGpu, readPicture } from './launchWithWebGpu'
import type { Thing, Tools } from './page'

declare global {
  interface Window {
    tools: Tools
  }
}

const [WIDTH, HEIGHT] = [1200, 400]

let browser: Browser
let files: Map<string, string>
let pages: Page[] = []

beforeAll(async () => {
  // Built as the site is, and served from memory: no server and no port.
  const built = await build({
    configFile: false,
    logLevel: 'warn',
    build: {
      write: false,
      target: 'esnext',
      rolldownOptions: {
        input: fileURLToPath(new URL('page.ts', import.meta.url)),
        output: { entryFileNames: 'page.js' },
      },
    },
  })
  if (Array.isArray(built) || !('output' in built)) throw new Error('No build')
  files = new Map(
    built.output.map((file) => [
      `/${file.fileName}`,
      file.type === 'chunk' ? file.code : '',
    ])
  )
})

/** Open the page. `before` runs in it before any of its own code. */
async function open(before?: () => void) {
  const page = await browser.newPage({
    viewport: { width: WIDTH, height: HEIGHT },
  })
  pages.push(page)
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) {
      problems.push(message.text())
    }
  })
  await page.route('**/*', (route) => {
    const body = files.get(new URL(route.request().url()).pathname)
    return body === undefined
      ? route.fulfill({
          contentType: 'text/html',
          body: `<body style="margin:0;background:#000">
            <canvas style="display:block;width:${WIDTH}px;height:${HEIGHT}px"></canvas>
            <script type="module" src="/page.js"></script>`,
        })
      : route.fulfill({ contentType: 'text/javascript', body })
  })
  if (before !== undefined) await page.addInitScript(before)
  await page.goto(ADDRESS)
  await page.waitForFunction(() => 'tools' in window)
  return { page, problems }
}

/** Stop the process that draws, as a crash of the driver does. The browser starts a new one. */
async function crashGraphics() {
  const session = await browser.newBrowserCDPSession()
  await session.send('Browser.crashGpuProcess')
}

async function show(page: Page, ...things: Thing[]) {
  await page.evaluate((all) => window.tools.show(all), things)
  return readPicture(page)
}

type Picture = Awaited<ReturnType<typeof readPicture>>
type Box = [left: number, top: number, width: number, height: number]

/** Where `page.ts` puts the things that are drawn in white. */
const PLACES = {
  ship: [345, 175, 50, 50],
  rock: [780, 145, 95, 110],
  word: [590, 130, 60, 80],
} satisfies Partial<Record<Thing, Box>>

function colorAt({ pixels, width }: Picture, x: number, y: number) {
  const at = (y * width + x) * 4
  const [red = 0, green = 0, blue = 0] = pixels.slice(at, at + 3)
  return { red, green, blue }
}

const isWhite = (picture: Picture, x: number, y: number) => {
  const { red, green, blue } = colorAt(picture, x, y)
  return Math.min(red, green, blue) > 225
}

function whitePixels(picture: Picture, [left, top, width, height]: Box) {
  let count = 0
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      if (isWhite(picture, x, y)) count++
    }
  }
  return count
}

/** How wide and how high the white things in a picture are, all together. */
function whiteBox(picture: Picture) {
  const [across, down]: [number[], number[]] = [[], []]
  for (let y = 0; y < picture.height; y++) {
    for (let x = 0; x < picture.width; x++) {
      if (!isWhite(picture, x, y)) continue
      across.push(x)
      down.push(y)
    }
  }
  const extent = (list: number[]) =>
    list.length === 0 ? 0 : Math.max(...list) - Math.min(...list) + 1
  return { width: extent(across), height: extent(down) }
}

function different(a: Picture, b: Picture) {
  return a.pixels.filter((value, i) => value !== b.pixels[i]).length
}

describe('with a shared browser', () => {
  beforeAll(async () => {
    browser = await launchWithWebGpu()
  })
  afterAll(() => browser.close())
  afterEach(async () => {
    for (const page of pages) await page.close()
    pages = []
  })

  it('draws the globe, the cells and everything that flies', async () => {
    const { page, problems } = await open()
    expect(await page.evaluate(() => window.tools.start())).toBe('ok')

    const all = await show(page, 'ship', 'rock', 'word', 'cell')
    expect(whitePixels(all, PLACES.ship)).toBeGreaterThan(50)
    expect(whitePixels(all, PLACES.rock)).toBeGreaterThan(300)
    expect(whitePixels(all, PLACES.word)).toBeGreaterThan(100)

    // The same lists, now empty: what is left is the globe on its background.
    const globe = await show(page)
    for (const place of Object.values(PLACES)) {
      expect(whitePixels(globe, place)).toBe(0)
    }
    expect(colorAt(globe, 5, 5)).toEqual({ red: 15, green: 23, blue: 41 })
    const ball = colorAt(globe, 300, 200)
    expect(ball.green).toBeGreaterThan(80)
    expect(ball.blue).toBeGreaterThan(ball.red)

    // A lit cell brightens the globe, and a marker of spawn debug is red over blue.
    const lit = colorAt(all, 580, 110)
    expect(lit.green).toBeGreaterThan(colorAt(globe, 580, 110).green + 20)
    const marked = colorAt(await show(page, 'marker'), 580, 110)
    expect(marked.red).toBeGreaterThan(200)
    expect(marked.green).toBeLessThan(100)

    await page.evaluate(() => window.tools.dispose())
    expect(problems).toEqual([])
  })

  it('shows the whole globe from far enough away, in the same light', async () => {
    const { page, problems } = await open()
    await page.evaluate(() => window.tools.start())
    const near = colorAt(await show(page), 600, 200)
    await page.evaluate(() => {
      window.tools.distance = 13.3
    })
    const picture = await show(page)
    const far = colorAt(picture, 600, 200)
    for (const part of ['red', 'green', 'blue'] as const) {
      expect(far[part] / near[part]).toBeGreaterThan(0.7)
      expect(far[part] / near[part]).toBeLessThan(1.1)
    }

    // It is round, and there is sky on every side. The canvas is 400 pixels high.
    const sky = { red: 15, green: 23, blue: 41 }
    for (const [x, y] of [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ] as const) {
      const at = (pixels: number) =>
        colorAt(picture, 600 + x * pixels, 200 + y * pixels)
      expect(at(170)).not.toEqual(sky)
      expect(at(196)).toEqual(sky)
    }
    expect(problems).toEqual([])
  })

  it('leans to the top of the screen, and shows the horizon there', async () => {
    const { page, problems } = await open()
    await page.evaluate(() => window.tools.start())
    const before = whiteBox(await show(page, 'word'))
    await page.evaluate(() => {
      const [x, w] = [Math.sin(0.25), Math.cos(0.25)]
      Object.assign(window.tools.tilt, { x, w })
    })
    const picture = await show(page, 'word')
    // The horizon is 40° from straight down, and the middle of the screen 29°.
    const sky = { red: 15, green: 23, blue: 41 }
    expect(colorAt(picture, 600, 90)).toEqual(sky)
    expect(colorAt(picture, 600, 115)).not.toEqual(sky)
    expect(colorAt(picture, 600, 395)).not.toEqual(sky)
    // What was in the middle is below it now, and still upright.
    expect(whitePixels(picture, [500, 0, 200, 250])).toBe(0)
    expect(whitePixels(picture, [500, 250, 200, 150])).toBeGreaterThan(50)
    const { width, height } = whiteBox(picture)
    expect(width / height).toBeGreaterThan((before.width / before.height) * 0.9)
    expect(problems).toEqual([])
  })

  it('stops, and can draw a single picture', async () => {
    const { page, problems } = await open()
    await page.evaluate(() => window.tools.start())
    await show(page, 'ship')

    expect(await page.evaluate(() => window.tools.stopAndDrawOne())).toEqual([
      0, 1,
    ])
    expect(whitePixels(await readPicture(page), PLACES.ship)).toBeGreaterThan(
      50
    )
    expect(problems).toEqual([])
  })

  it('draws in the size that the canvas has now, and stretches nothing', async () => {
    const { page, problems } = await open()
    await page.evaluate(() => window.tools.start())
    const before = whiteBox(await show(page, 'word'))
    expect(before.width).toBeGreaterThan(30)
    await page.evaluate(() => window.tools.stopAndDrawOne())

    // The height of the canvas says how large things are. Its width only adds or takes away at the sides.
    for (const size of [
      { width: 600, height: HEIGHT },
      { width: WIDTH, height: HEIGHT / 2 },
      { width: 150, height: 300 },
    ]) {
      await page.evaluate(
        (to) => window.tools.drawAt(to.width, to.height),
        size
      )
      const picture = await readPicture(page)
      expect(picture).toMatchObject(size)
      const box = whiteBox(picture)
      const scale = size.height / HEIGHT
      expect(Math.abs(box.width - before.width * scale)).toBeLessThan(2)
      expect(Math.abs(box.height - before.height * scale)).toBeLessThan(2)
    }
    expect(problems).toEqual([])
  })

  it('has the same colours for a world on the map with the lamps and without', async () => {
    const { page, problems } = await open()
    await page.evaluate(() => window.tools.start())
    const world = async (id: WorldId, how: 'lit' | 'far') => {
      await page.evaluate(([...all]) => window.tools.showOnMap(...all), [
        id,
        how,
      ] as const)
      return readPicture(page)
    }
    await world('home', 'lit')
    // The shapes of the map take a moment.
    await page.waitForTimeout(500)
    const empty = await show(page)
    // home has the lamps of Lite, and halo has a light of its own.
    for (const id of ['home', 'halo'] as const) {
      const [lit, far] = [await world(id, 'lit'), await world(id, 'far')]
      expect(different(lit, empty)).toBeGreaterThan(1000)
      const steps = lit.pixels.map((value, i) =>
        Math.abs(value - (far.pixels[i] ?? NaN))
      )
      // Out of 255. More than that only at the edge of the ball, where a pixel is a mix.
      const visible = steps.filter((step) => step > 6).length
      expect(visible / different(lit, empty)).toBeLessThan(0.01)
    }
    expect(problems).toEqual([])
  })

  it('has the other bodies in the first picture that shows them', async () => {
    const { page, problems } = await open()
    await page.evaluate(() => window.tools.drawTwo('deep'))
    // A green ball near the middle, and nothing around it.
    const picture = await readPicture(page)
    const sky = { red: 15, green: 23, blue: 41 }
    expect(colorAt(picture, 5, 5)).toEqual(sky)
    expect(colorAt(picture, 634, 208).green).toBeGreaterThan(80)
    expect(problems).toEqual([])
  })

  it('tells apart a missing WebGPU and any other fault', async () => {
    const noBrowser = await open(() => {
      Object.defineProperty(Navigator.prototype, 'gpu', { value: undefined })
    })
    expect(await noBrowser.page.evaluate(() => window.tools.start())).toBe(
      'no WebGPU: This browser has no WebGPU'
    )

    const noAdapter = await open(() => {
      GPU.prototype.requestAdapter = () => Promise.resolve(null)
    })
    expect(await noAdapter.page.evaluate(() => window.tools.start())).toBe(
      'no WebGPU: This computer has no WebGPU'
    )

    const broken = await open(() => {
      GPUAdapter.prototype.requestDevice = () =>
        Promise.reject(new Error('The device is broken'))
    })
    expect(await broken.page.evaluate(() => window.tools.start())).toBe(
      'fault: Error: The device is broken'
    )
  })
})

// One fresh browser per test, because these crash the GPU process.
describe('when the graphics device is lost', () => {
  beforeEach(async () => {
    browser = await launchWithWebGpu()
  })
  afterEach(async () => {
    pages = []
    await browser.close()
  })

  it('draws the last picture again when the device is lost in a pause', async () => {
    const { page } = await open()
    await page.evaluate(() => window.tools.start())
    await show(page, 'ship')
    await page.evaluate(() => window.tools.stopAndDrawOne())
    const before = await readPicture(page)

    await crashGraphics()
    await page.waitForFunction(() => window.tools.devices === 2)
    await expect
      .poll(async () => different(await readPicture(page), before), {
        timeout: 20_000,
      })
      .toBe(0)
    expect(whitePixels(before, PLACES.ship)).toBeGreaterThan(50)
  })

  it('goes on when the graphics device is lost', async () => {
    const { page } = await open()
    await page.evaluate(() => window.tools.start())
    const onMap = async () => {
      await page.evaluate(() => window.tools.showOnMap('deep', 'far'))
      // The shapes of the map take a moment.
      await page.waitForTimeout(500)
      return readPicture(page)
    }
    const mapBefore = await onMap()
    const before = await show(page, 'ship', 'rock', 'word', 'cell')

    await crashGraphics()
    await page.waitForFunction(() => window.tools.devices === 2)
    const after = await show(page, 'ship', 'rock', 'word', 'cell')

    expect(await page.evaluate(() => window.tools.losses)).toEqual(['unknown'])
    expect(await page.evaluate(() => window.tools.reports)).toEqual([])
    expect(different(after, before)).toBe(0)
    expect(different(mapBefore, before)).toBeGreaterThan(1000)
    expect(different(await onMap(), mapBefore)).toBe(0)
  })

  it('says so when a lost graphics device cannot be replaced', async () => {
    const { page } = await open()
    await page.evaluate(() => window.tools.start())
    await page.evaluate(() => {
      GPU.prototype.requestAdapter = () => Promise.resolve(null)
    })

    await crashGraphics()
    await page.waitForFunction(() => window.tools.reports.length > 0)

    expect(await page.evaluate(() => window.tools.reports)).toEqual([
      'NoWebGpuError: This computer has no WebGPU',
    ])
  })
})
