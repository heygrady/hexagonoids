// Plays the same game in two builds of the site, stops both at the same frames, and compares every pixel.
//
//   node compare.mjs <old build> <new build> <where to put pictures> <frames...>
//
// GAME says what to play: `alone`, `arena` or `observe`.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { launch, open, serve, settle } from './browser.mjs'

const [before, after, out, ...stops] = process.argv.slice(2)
const frames = stops.map(Number)
mkdirSync(out, { recursive: true })

const servers = [await serve(before), await serve(after)]
const browser = await launch()
try {
  const shots = []
  for (const { url } of servers) {
    const { context, page, messages } = await open(browser, url)
    await settle(page)
    const pictures = []
    let played = 0
    for (const stop of frames) {
      await page.evaluate(
        (count) => window.clock.play(count, 1000 / 60),
        stop - played
      )
      played = stop
      await page.waitForTimeout(250)
      pictures.push((await page.screenshot()).toString('base64'))
    }
    shots.push(pictures)
    const errors = messages.filter((message) => /error/i.test(message))
    if (errors.length > 0) console.log(errors.slice(0, 5))
    await context.close()
  }

  const page = await browser.newPage()
  for (const [i, frame] of frames.entries()) {
    const result = await page.evaluate(measure, [shots[0][i], shots[1][i]])
    for (const [name, picture] of Object.entries(result.pictures)) {
      const file = join(out, `frame-${frame}-${name}.png`)
      writeFileSync(file, Buffer.from(picture.split(',')[1], 'base64'))
    }
    console.log(`frame ${frame}`, JSON.stringify(result.numbers))
  }
} finally {
  await browser.close()
  for (const server of servers) server.close()
}

async function measure([a, b]) {
  const read = async (data) => {
    const image = new Image()
    image.src = `data:image/png;base64,${data}`
    await image.decode()
    const canvas = new OffscreenCanvas(image.width, image.height)
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    return context.getImageData(0, 0, image.width, image.height)
  }
  const [left, right] = [await read(a), await read(b)]
  const { width, height } = left
  const difference = new ImageData(width, height)
  const counts = [0, 0, 0, 0]
  const sums = [0, 0, 0]
  let max = 0
  for (let i = 0; i < left.data.length; i += 4) {
    let worst = 0
    for (let c = 0; c < 3; c++) {
      const d = right.data[i + c] - left.data[i + c]
      sums[c] += d
      worst = Math.max(worst, Math.abs(d))
      difference.data[i + c] = Math.min(255, Math.abs(d) * 20)
    }
    difference.data[i + 3] = 255
    max = Math.max(max, worst)
    for (const [k, limit] of [0, 2, 8, 32].entries()) {
      if (worst > limit) counts[k]++
    }
  }
  const total = width * height
  const paint = (parts) => {
    const canvas = document.createElement('canvas')
    canvas.width = width * parts.length
    canvas.height = height
    const context = canvas.getContext('2d')
    for (const [i, part] of parts.entries()) {
      context.putImageData(part, i * width, 0)
    }
    return canvas.toDataURL()
  }
  const share = (n) => `${((n / total) * 100).toFixed(3)}%`
  return {
    pictures: { both: paint([left, right]), difference: paint([difference]) },
    numbers: {
      size: [width, height],
      max,
      average: sums.map((sum) => Number((sum / total).toFixed(2))),
      any: share(counts[0]),
      over2: share(counts[1]),
      over8: share(counts[2]),
      over32: share(counts[3]),
    },
  }
}
