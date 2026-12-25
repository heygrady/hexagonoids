import { type Browser, chromium, type Page } from 'playwright-core'

/** Any page on this address is made up by the test. WebGPU needs a page that counts as secure. */
export const ADDRESS = 'http://localhost/'

const SOFTWARE = [
  '--enable-unsafe-webgpu',
  '--use-webgpu-adapter=swiftshader',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
]
/** On Linux, showing a WebGPU canvas on the page can need Vulkan for the rest of the browser too. */
const VULKAN = [
  '--enable-features=Vulkan',
  '--use-vulkan=swiftshader',
  '--disable-vulkan-fallback-to-gl-for-testing',
  '--ignore-gpu-blocklist',
]

/** From the smallest download and the fewest flags to the most. */
let ways = [
  { name: 'headless shell', args: SOFTWARE },
  { name: 'headless shell, Vulkan', args: [...SOFTWARE, ...VULKAN] },
  { name: 'full Chromium', channel: 'chromium', args: SOFTWARE },
  {
    name: 'full Chromium, Vulkan',
    channel: 'chromium',
    args: [...SOFTWARE, ...VULKAN],
  },
]

/**
 * Start Chromium with WebGPU in software, so that it needs no graphics card. Which flags work differs
 * between systems, so this takes the first way that puts a red canvas on a page, and keeps to it.
 */
export async function launchWithWebGpu(): Promise<Browser> {
  const problems: string[] = []
  for (const way of ways) {
    const { name, ...options } = way
    let browser: Browser | undefined
    try {
      browser = await chromium.launch(options)
      const result = await tryRedCanvas(await browser.newPage())
      if (result === 'red') {
        if (ways.length > 1) {
          console.info(`WebGPU in software: ${name}, ${browser.version()}`)
          ways = [way]
        }
        return browser
      }
      problems.push(`${name}, ${browser.version()}: ${result}`)
    } catch (error) {
      problems.push(`${name}: ${String(error).split('\n')[0]}`)
    }
    await browser?.close()
  }
  throw new Error(
    [
      `No WebGPU on ${process.platform} ${process.arch}, so the renderer was not tested. Tried:`,
      ...problems.map((problem) => `- ${problem}`),
      'What to try next is in .devnotes/projects/01-babylon-lite/browser-test.md.',
    ].join('\n')
  )
}

async function tryRedCanvas(page: Page): Promise<string> {
  await page.route('**/*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<body style="margin:0;background:#000"><canvas width="64" height="64"></canvas>',
    })
  )
  await page.goto(ADDRESS)
  const problem = await page.evaluate(async () => {
    const gpu = (navigator as Partial<Navigator>).gpu
    if (gpu === undefined) return 'navigator.gpu is missing'
    const adapter = await gpu.requestAdapter()
    if (adapter === null) return 'no adapter'
    const device = await adapter.requestDevice()
    const context = document.querySelector('canvas')?.getContext('webgpu')
    if (!(context instanceof GPUCanvasContext)) return 'no WebGPU canvas'
    context.configure({ device, format: gpu.getPreferredCanvasFormat() })
    const draw = () => {
      const encoder = device.createCommandEncoder()
      const view = context.getCurrentTexture().createView()
      encoder
        .beginRenderPass({
          colorAttachments: [
            {
              view,
              loadOp: 'clear',
              storeOp: 'store',
              clearValue: [1, 0, 0, 1],
            },
          ],
        })
        .end()
      device.queue.submit([encoder.finish()])
    }
    for (let i = 0; i < 3; i++) {
      draw()
      await new Promise(requestAnimationFrame)
    }
    return undefined
  })
  if (problem !== undefined) return problem
  const { pixels } = await readPicture(page)
  const middle = pixels.slice(0, 3).join(', ')
  await page.close()
  return middle === '255, 0, 0'
    ? 'red'
    : `there is an adapter, but the canvas shows ${middle} and not 255, 0, 0`
}

/** What a person would see, as red, green, blue and opacity for each pixel. */
export async function readPicture(
  page: Page
): Promise<{ width: number; height: number; pixels: number[] }> {
  const image = await page.locator('canvas').screenshot()
  return page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
    const bitmap = await createImageBitmap(new Blob([bytes]))
    const { width, height } = bitmap
    const context = new OffscreenCanvas(width, height).getContext('2d')
    if (context === null) throw new Error('No canvas to read the picture with')
    context.drawImage(bitmap, 0, 0)
    const { data } = context.getImageData(0, 0, width, height)
    return { width, height, pixels: Array.from(data) }
  }, image.toString('base64'))
}
