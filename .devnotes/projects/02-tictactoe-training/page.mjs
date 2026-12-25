// node page.mjs <folder with dist> <name> <runs> <seconds> <generations per match> <out.jsonl>
// A visitor who plays random moves without a pause while the page trains. After the given time it
// examines the opponent of the next match, as the page saved it.
import { appendFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { takeExam } from '@heygrady/tictactoe-environment'
import { neatAI } from '@heygrady/tictactoe-game'
import { championExecutor } from '@neat-evolution/evolution-session'
import { algorithms } from '@neat-evolution/evolution-session/algorithms'
import { chromium } from 'playwright-core'

const [folder, name, runs, seconds, perMatch, out] = process.argv.slice(2)
const types = {
  html: 'text/html',
  js: 'text/javascript',
  css: 'text/css',
  svg: 'image/svg+xml',
  json: 'application/json',
}
const server = createServer(async (request, response) => {
  let path = new URL(request.url, 'http://x').pathname
  if (path.endsWith('/')) path += 'index.html'
  try {
    const body = await readFile(`${folder}/dist${path}`)
    response
      .writeHead(200, {
        'content-type':
          types[path.split('.').at(-1)] ?? 'application/octet-stream',
      })
      .end(body)
  } catch {
    response.writeHead(404).end()
  }
}).listen(0, '127.0.0.1')
await new Promise((r) => server.on('listening', r))
const url = `http://127.0.0.1:${server.address().port}/experiments/tictactoe/`
const browser = await chromium.launch()
for (let run = 0; run < +runs; run++) {
  const context = await browser.newContext()
  const page = await context.newPage()
  const problems = []
  page.on('pageerror', (e) => problems.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text())
  })
  // 4 workers for both pages
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'hardwareConcurrency', { value: 5 })
  )
  const stored = (key) =>
    page.evaluate(async (key) => {
      const open = indexedDB.open('keyval-store')
      open.onupgradeneeded = () => open.result.createObjectStore('keyval')
      await new Promise((resolve) => (open.onsuccess = resolve))
      const get = open.result
        .transaction('keyval')
        .objectStore('keyval')
        .get(key)
      await new Promise((resolve) => (get.onsuccess = resolve))
      open.result.close()
      return get.result && JSON.stringify(get.result)
    }, key)
  await page.route('**/blank', (route) =>
    route.fulfill({ contentType: 'text/html', body: '' })
  )
  await page.goto(url.replace('/experiments/tictactoe/', '/blank'))
  // Only the generations for each match differ from what a new visitor has.
  await page.evaluate(async (generationsPerMatch) => {
    const open = indexedDB.open('keyval-store')
    open.onupgradeneeded = () => open.result.createObjectStore('keyval')
    await new Promise((resolve) => (open.onsuccess = resolve))
    const write = open.result.transaction('keyval', 'readwrite')
    write
      .objectStore('keyval')
      .put({ committed: { generationsPerMatch } }, 'tictactoe-settings')
    await new Promise((resolve) => (write.oncomplete = resolve))
    open.result.close()
  }, +perMatch)
  await page.goto(url)
  await page.locator('.stat').first().waitFor()
  await page.evaluate(() => {
    setInterval(() => {
      const empty = [...document.querySelectorAll('span.text-7xl')].filter(
        (s) => s.textContent.trim() === ''
      )
      if (empty.length > 0)
        empty[Math.floor(Math.random() * empty.length)].parentElement.click()
    }, 60)
  })
  await new Promise((r) => setTimeout(r, +seconds * 1000))
  const text = await page.locator('.stats').first().innerText()
  const score = await page.locator('.stats').last().innerText()
  const saved = JSON.parse(
    (await stored('tictactoe-population-NEAT-GELU')) ?? 'null'
  )
  const champion = saved?.champion ?? saved?.checkpoint?.best
  let exam
  if (champion) {
    const executor = championExecutor(algorithms.NEAT, champion)
    const e = takeExam((b, p, o) => neatAI(b, p, { ...o, executor }))
    exam = [e.lossToRandom, e.lossToPerfect]
  }
  const generation = saved?.checkpoint?.generation ?? saved?.generation
  // How strong each population is alone, and whether they really are different ones.
  const alone = saved?.populations?.map(({ champion }) => {
    const executor = championExecutor(algorithms.NEAT, champion)
    const e = takeExam((b, p, o) => neatAI(b, p, { ...o, executor }))
    return [e.lossToRandom, e.lossToPerfect]
  })
  const different = new Set(
    saved?.populations?.map(({ champion }) => JSON.stringify(champion.genome))
  ).size
  appendFileSync(
    out,
    JSON.stringify({
      name,
      run,
      perMatch: +perMatch,
      seconds: +seconds,
      exam,
      alone,
      different,
      generation,
      from: champion?.generation,
      text: text.replace(/\s+/g, ' '),
      score: score.replace(/\s+/g, ' '),
      problems,
    }) + '\n'
  )
  await context.close()
}
await browser.close()
server.close()
console.log('done')
