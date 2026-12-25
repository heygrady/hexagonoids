import { createServer } from 'node:http'
import { chromium } from 'playwright-core'
import { rolldown } from 'rolldown'
import { measure } from './work.mjs'
const b = await rolldown({
    input: new URL('worker.mjs', import.meta.url).pathname,
    logLevel: 'silent',
    platform: 'browser',
  }),
  { output } = await b.generate({ format: 'iife' }),
  code = output[0].code
const server = createServer((q, r) => {
  r.setHeader(
    'content-type',
    q.url === '/w.js' ? 'text/javascript' : 'text/html'
  )
  r.end(q.url === '/w.js' ? code : '<!doctype html><title>x</title>')
}).listen(0, '127.0.0.1')
await new Promise((r) => server.once('listening', r))
const browser = await chromium.launch(),
  page = await browser.newPage()
await page.goto(`http://127.0.0.1:${server.address().port}/`)
for (const n of [1, 3]) {
  const r = await page.evaluate(
    (n) =>
      Promise.all(
        Array.from(
          { length: n },
          (_, k) =>
            new Promise((ok, no) => {
              const w = new Worker('/w.js')
              w.onerror = (e) => no(e.message)
              w.onmessage = (e) => {
                w.terminate()
                ok(e.data)
              }
              w.postMessage({ ms: 8000, name: 'w' + k })
            })
        )
      ),
    n
  )
  console.log(
    n,
    'workers in Chromium:',
    r.map((x) => Math.round(x.perSecond / 1000) + 'k').join(' '),
    'ticks a second, together',
    Math.round(r.reduce((s, x) => s + x.perSecond, 0) / 1000) + 'k'
  )
}
await browser.close()
server.close()
measure(2000, 'warm')
console.log(
  'one thread in Node:',
  Math.round(measure(6000, 'w0').perSecond / 1000) + 'k'
)
