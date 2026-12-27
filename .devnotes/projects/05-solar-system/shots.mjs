// node shots.mjs <build of the site> <where to put the pictures> [--worlds moon,earth] [--seconds 6] [--rocks medium] [--size 1280x720]
// The arena on each world, from the three distances of the view key. The game plays by itself with the clock of the scripts of the
// app, so it starts at the same place of each globe. Makes a sheet for every six worlds, and says how long
// the page works on a picture.
import { mkdirSync, writeFileSync } from 'node:fs'

import { launch, serve } from '../../../apps/hexagonoids/scripts/browser.mjs'
import { engine } from '../03-hexagonoids-training/pilots.mjs'

const words = process.argv.slice(2)
const option = (name, value) => {
  const i = words.indexOf(`--${name}`)
  return i < 0 ? value : words.splice(i, 2)[1]
}
const worlds = option('worlds', Object.keys(engine.WORLDS).join(',')).split(',')
const rocks = option('rocks', 'medium')
const seconds = Number(option('seconds', 6))
const [width, height] = option('size', '1280x720').split('x').map(Number)
const [site, out] = words
mkdirSync(out, { recursive: true })

const clock = new URL(
  '../../../apps/hexagonoids/scripts/pageClock.js',
  import.meta.url
).pathname
const SETTINGS = { sound: false, opponents: 8, rocks }
const STEPS = ['near', 'further', 'globe']

const server = await serve(site)
const browser = await launch()
const pictures = {}
try {
  for (const world of worlds) {
    const context = await browser.newContext({ viewport: { width, height } })
    const page = await context.newPage()
    const messages = []
    page.on('console', (m) => messages.push(m.text()))
    page.on('pageerror', (error) => messages.push(`ERROR ${error.message}`))
    await page.addInitScript({ path: clock })
    await page.addInitScript((settings) => {
      // Nobody learns here, so that it takes one core and not all, and every game is the same. Rule-based pilots fly.
      window.Worker = class extends EventTarget {
        postMessage() {}
        terminate() {}
      }
      window.game = 'arena'
      localStorage.setItem('hexagonoids:settings', JSON.stringify(settings))
    }, SETTINGS)
    await page.goto(`${server.url}/mode/play?world=${world}`)
    await page.evaluate(async () => {
      const wait = async () => {
        window.clock.step(0)
        await new Promise((resolve) => setTimeout(resolve, 25))
      }
      const isReady = () => document.querySelector('.game-menu-screen') !== null
      for (let i = 0; !isReady(); i++) {
        if (i > 4000) throw new Error('The game did not start')
        await wait()
      }
      for (let i = 0; i < 40; i++) await wait()
    })
    await page.evaluate((n) => window.clock.play(n, 1000 / 60), seconds * 60)
    pictures[world] = []
    const times = []
    for (const step of STEPS) {
      if (step !== 'near') {
        await page.keyboard.press('v')
        await page.evaluate(() => window.clock.play(80, 1000 / 60))
      }
      const taken = await page.evaluate(async () => {
        const list = []
        await window.clock.play(180, 1000 / 60, (ms) => list.push(ms))
        return list.toSorted((a, b) => a - b)
      })
      times.push(
        `${step} ${taken[90].toFixed(2)} ms, 99% ${taken[178].toFixed(2)}`
      )
      await page.waitForTimeout(150)
      const png = await page.screenshot()
      writeFileSync(`${out}/${world}-${step}.png`, png)
      pictures[world].push(png.toString('base64'))
    }
    const errors = messages.filter((message) => /error/i.test(message))
    console.log(
      world.padEnd(8),
      times.join(' | '),
      errors.slice(0, 3).join('\n')
    )
    await context.close()
  }

  const page = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
  })
  for (let i = 0; i < worlds.length; i += 6) {
    const rows = worlds.slice(i, i + 6).map((id) => {
      const { name, radius } = engine.WORLDS[id]
      const images = pictures[id].map(
        (png) => `<img src="data:image/png;base64,${png}">`
      )
      return `<h2>${name} <small>${radius}</small></h2><div>${images.join('')}</div>`
    })
    await page.setContent(
      `<style>body{margin:12px;background:#000;color:#ddd;font:20px sans-serif}h2{font-size:20px;margin:10px 0 6px}small{color:#888}div{display:flex;gap:6px}img{width:33%}</style>${rows.join('')}`
    )
    const sheet = `${out}/sheet-${i / 6 + 1}.png`
    await page.screenshot({ path: sheet, fullPage: true })
    console.log(sheet)
  }
} finally {
  await browser.close()
  server.close()
}
