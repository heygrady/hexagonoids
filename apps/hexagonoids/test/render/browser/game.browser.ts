import { existsSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import type { Browser, Page } from 'playwright-core'
import { afterAll, beforeAll, expect, it } from 'vite-plus/test'

import { ADDRESS, launchWithWebGpu } from './launchWithWebGpu'

/** The site that `yarn build` made. */
const site = fileURLToPath(new URL('../../../dist', import.meta.url))
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
}

declare global {
  interface Window {
    /** How many pictures the page has sent to the graphics card. */
    pictures: number
  }
}

let browser: Browser
beforeAll(async () => {
  browser = await launchWithWebGpu()
})
afterAll(() => browser.close())

/** Open the front page of the built site, from memory. `before` runs in it before any of its own code. */
async function open(before?: () => void) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })
  await page.route('**/*', (route) => {
    const { pathname } = new URL(route.request().url())
    const file = join(site, pathname === '/' ? 'index.html' : pathname)
    if (!existsSync(file)) return route.fulfill({ status: 404 })
    const contentType = TYPES[extname(file)] ?? 'application/octet-stream'
    return route.fulfill({ contentType, body: readFileSync(file) })
  })
  await page.addInitScript(() => {
    window.pictures = 0
    if (!('GPUQueue' in window)) return
    const submit = Reflect.get(GPUQueue.prototype, 'submit')
    GPUQueue.prototype.submit = function (...args) {
      window.pictures++
      return submit.apply(this, args)
    }
  })
  if (before !== undefined) await page.addInitScript(before)
  await page.goto(ADDRESS)
  return { page, problems }
}

const pictures = (page: Page) => page.evaluate(() => window.pictures)

/** How many pictures there are in half a second. */
async function picturesFor(page: Page) {
  const before = await pictures(page)
  await page.waitForTimeout(500)
  return (await pictures(page)) - before
}

/** The size of the picture, and the size at which the page shows it. */
const sizes = (page: Page) =>
  page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => ({
    picture: [canvas.width, canvas.height],
    page: [canvas.clientWidth, canvas.clientHeight],
  }))

it('plays, stands still in a pause and out of view, and follows the window', async () => {
  const { page, problems } = await open(() => {
    // Without opponents, so without the workers in which they learn. Those cannot load a site from memory.
    localStorage.setItem('hexagonoids:settings', '{"opponents":0}')
  })
  await page.getByRole('button', { name: 'Arena' }).waitFor()
  await expect.poll(() => picturesFor(page)).toBeGreaterThan(0)
  await page.keyboard.press('Space')
  const play = page.getByRole('button', { name: 'Play' })
  await play.waitFor()
  await page.keyboard.press('Space')
  await play.waitFor({ state: 'detached' })

  const phone = { width: 390, height: 844 }
  await page.setViewportSize(phone)
  await expect
    .poll(() => sizes(page))
    .toEqual({ picture: [390, 219], page: [390, 219] })

  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Resume' }).waitFor()
  await expect.poll(() => picturesFor(page)).toBe(0)
  const before = await pictures(page)
  await page.setViewportSize({ width: 1280, height: 720 })
  await expect
    .poll(() => sizes(page))
    .toEqual({ picture: [1280, 720], page: [1280, 720] })
  expect((await pictures(page)) - before).toBeGreaterThan(0)
  await expect.poll(() => picturesFor(page)).toBe(0)

  await page.keyboard.press('Escape')
  await expect.poll(() => picturesFor(page)).toBeGreaterThan(0)
  await page.evaluate(() => window.scrollTo(0, 700))
  await expect.poll(() => picturesFor(page)).toBe(0)
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect.poll(() => picturesFor(page)).toBeGreaterThan(0)
  expect(problems).toEqual([])
})

it('says what is missing in a browser without WebGPU, and logs no error', async () => {
  const { page, problems } = await open(() => {
    Object.defineProperty(Navigator.prototype, 'gpu', { value: undefined })
  })
  const message = page.getByRole('alert')
  await message.waitFor()
  expect(await message.textContent()).toContain('Hexagonoids needs WebGPU')
  expect(await page.getByRole('button').count()).toBe(0)
  expect(problems).toEqual([])
})
