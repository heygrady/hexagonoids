// node looks.mjs <folder> [--worlds home,pale] [--lats 60,0,-60] [--lngs 0] [--sees home,sun] [--over] [--zooms normal,globe] [--seconds 6] [--times 0,273] [--size 960x540] [--lights file.json]
// Pictures of a game on each world, from places of one's choice, or of the map (`--zooms map`), and all of them on one sheet: a row for each world. It needs no
// build. The game is the same every time. Rule-based pilots fly the others.
//
// `--sees` puts the player where a body is beside the globe, or right over the player with `--over`. `--times` says what the clock of the
// solar system shows, in seconds: Brim is dark at 273, Amber at 41, and the shadow of Brim is on Magnus at 118. `--lights` tries other
// lights: a file with some of those in `worldLights.ts`, by the ids of the worlds.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { build } from 'vite'

import { launch } from './browser.mjs'

const words = process.argv.slice(2)
const option = (name, value) => {
  const i = words.indexOf(`--${name}`)
  return i < 0 ? value : words.splice(i, 2)[1]
}
// Home first, so that one can compare the others with it.
const WORLDS = 'home,cinder,haze,pale,rust,magnus,brim,halo,amber,deep,ultima'
const worlds = option('worlds', WORLDS).split(',')
const lats = option('lats', '60,0,-60').split(',').map(Number)
const lngs = option('lngs', '0').split(',').map(Number)
// Bodies that one should see beside the globe, in place of a latitude and a longitude.
const sees = option('sees')?.split(',')
const zooms = option('zooms', 'normal,globe').split(',')
const seconds = Number(option('seconds', 6))
const times = option('times')?.split(',').map(Number)
const [width, height] = option('size', '960x540').split('x').map(Number)
const file = option('lights')
const lights = file === undefined ? {} : JSON.parse(readFileSync(file, 'utf8'))
// The bodies are over the player, and not beside the globe.
const over = words.includes('--over')
const [out] = words
mkdirSync(out, { recursive: true })

const { output } = await build({
  configFile: false,
  logLevel: 'warn',
  build: {
    write: false,
    target: 'esnext',
    rolldownOptions: {
      input: fileURLToPath(new URL('looks.page.ts', import.meta.url)),
      output: { entryFileNames: 'page.js' },
    },
  },
})
const code = new Map(output.map((part) => [`/${part.fileName}`, part.code]))

const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', (error) => console.log(`ERROR ${error.message}`))
  page.on('console', (m) => {
    if (m.type() !== 'log') console.log(m.text().slice(0, 600))
  })
  await page.route('**/*', (route) => {
    const body = code.get(new URL(route.request().url()).pathname)
    return body === undefined
      ? route.fulfill({
          contentType: 'text/html',
          // The site has this colour behind the canvas, which lets it through.
          body: `<body style="margin:0;background:#0f172a"><canvas style="display:block;width:100vw;height:100vh"></canvas><script type="module" src="/page.js"></script>`,
        })
      : route.fulfill({ contentType: 'text/javascript', body })
  })
  await page.goto('https://looks.test/')
  await page.waitForFunction(() => 'look' in window)
  // The other bodies are made after the first picture.
  await page.evaluate(() =>
    window.look({ world: 'home', lat: 0, lng: 0, zoom: 'normal', seconds: 0 })
  )
  await page.waitForTimeout(500)

  const rows = []
  for (const world of worlds) {
    const pictures = []
    for (const zoom of zooms) {
      const places =
        sees?.flatMap((body) =>
          (times ?? [undefined]).map((time) => ({
            lat: 0,
            lng: 0,
            sees: body,
            over,
            time,
          }))
        ) ??
        lats.flatMap((lat) =>
          lngs.flatMap((lng) =>
            times === undefined
              ? [{ lat, lng }]
              : times.map((time) => ({ lat, lng, time }))
          )
        )
      for (const place of places) {
        const what = { world, ...place, zoom, seconds, light: lights[world] }
        await page.evaluate((each) => window.look(each), what)
        await page.waitForTimeout(80)
        const png = await page.screenshot()
        const { lat, lng, time } = place
        const name = [world, zoom, place.sees ?? `${lat}-${lng}`]
        if (time !== undefined) name.push(time)
        writeFileSync(join(out, `${name.join('-')}.png`), png)
        pictures.push(png.toString('base64'))
      }
    }
    rows.push([world, pictures])
  }

  const images = (list) =>
    list.map((png) => `<img src="data:image/png;base64,${png}">`).join('')
  const sheet = await browser.newPage({
    viewport: { width: 1920, height: 1080 },
  })
  const across = rows[0][1].length
  await sheet.setContent(
    `<style>body{margin:8px;background:#000;color:#ddd;font:18px sans-serif}div{display:grid;grid-template-columns:70px repeat(${across},1fr);gap:4px;margin:0 0 4px;align-items:center}img{width:100%;display:block}</style>${rows
      .map(([world, list]) => `<div>${world}${images(list)}</div>`)
      .join('')}`
  )
  await sheet.screenshot({ path: join(out, 'sheet.png'), fullPage: true })
  console.log(join(out, 'sheet.png'))
} finally {
  await browser.close()
}
