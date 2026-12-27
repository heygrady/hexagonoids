// node fly.mjs <build of the site> <where to put the pictures> [--keys v,v,v,Right,Right,Up] [--every 0] [--frames 192] [--size 1280x720] [--sharp 1] [--world earth]
// Flies the map of the worlds, as the overseer. Each key is pressed, then the page draws pictures for 1.6 seconds of its clock (`--frames`), and
// the last one is kept. `--every 6` keeps every sixth one. It says how long a picture took after each key.
import { mkdirSync, writeFileSync } from 'node:fs'

import { launch, serve } from '../../../apps/hexagonoids/scripts/browser.mjs'

const words = process.argv.slice(2)
const option = (name, value) => {
  const i = words.indexOf(`--${name}`)
  return i < 0 ? value : words.splice(i, 2)[1]
}
const keys = option('keys', 'v,v,v,Right,Right,Right,Up').split(',')
const every = Number(option('every', 0))
const frames = Number(option('frames', 192))
const deviceScaleFactor = Number(option('sharp', 1))
const [width, height] = option('size', '1280x720').split('x').map(Number)
const world = option('world', 'earth')
const [site, out] = words
mkdirSync(out, { recursive: true })

const clock = new URL(
  '../../../apps/hexagonoids/scripts/pageClock.js',
  import.meta.url
).pathname
const NAMES = { Left: 'ArrowLeft', Right: 'ArrowRight', Up: 'ArrowUp' }
const FRAME = 1000 / 120

const server = await serve(site)
const browser = await launch()
try {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor,
  })
  const said = new Set()
  page.on('console', (m) => {
    if (said.has(m.text()) || !/error|warn/i.test(m.type())) return
    said.add(m.text())
    if (said.size < 5) console.log(m.text())
  })
  page.on('pageerror', (error) => console.log(`ERROR ${error.message}`))
  await page.addInitScript({ path: clock })
  await page.addInitScript(() => {
    // Nobody learns here, so that it takes one core and not all.
    window.Worker = class extends EventTarget {
      postMessage() {}
      terminate() {}
    }
    const { requestDevice } = GPUAdapter.prototype
    GPUAdapter.prototype.requestDevice = async function (...how) {
      window.device = await requestDevice.apply(this, how)
      return window.device
    }
    localStorage.setItem('hexagonoids:settings', '{"sound":false}')
  })
  await page.goto(`${server.url}/mode/play?world=${world}`)
  /** Draws pictures one after the other, and says how long the page worked on each, and how long it took with the graphics card. */
  const steps = (count, wait = 0) =>
    page.evaluate(
      async ([count, wait, frame]) => {
        const now = () => new Event('').timeStamp
        const times = []
        for (let i = 0; i < count; i++) {
          const start = now()
          window.clock.step(frame)
          const work = now() - start
          await window.device?.queue.onSubmittedWorkDone()
          times.push([work, now() - start])
          if (wait > 0) await new Promise((done) => setTimeout(done, wait))
        }
        return times
      },
      [count, wait, FRAME]
    )
  while (!(await page.$('.game-menu-screen'))) await steps(1, 25)
  await steps(40, 25)
  for (const key of ['ArrowDown', 'ArrowDown', 'Enter', 'Enter']) {
    await page.keyboard.press(key)
    await steps(4)
  }
  const shoot = async (name) => {
    await page.waitForTimeout(120)
    writeFileSync(`${out}/${name}.png`, await page.screenshot())
  }
  await steps(360)
  await shoot('0-start')
  for (const [i, key] of keys.entries()) {
    await page.keyboard.press(NAMES[key] ?? key)
    const name = `${i + 1}-${key}`
    let times = []
    if (every > 0) {
      for (let n = 0; n < frames; n += every) {
        times.push(...(await steps(every)))
        await shoot(`${name}-${String(n + every).padStart(3, '0')}`)
      }
    } else {
      times = await steps(frames)
      await shoot(name)
    }
    const report = (which) => {
      const sorted = times.map((time) => time[which]).toSorted((a, b) => a - b)
      const at = (share) =>
        sorted[Math.floor((sorted.length - 1) * share)].toFixed(1)
      return `${at(0.5)} ms, 99% ${at(0.99)}, most ${at(1)}`
    }
    console.log(`${name}: the page ${report(0)}; with the card ${report(1)}`)
  }
} finally {
  await browser.close()
  server.close()
}
