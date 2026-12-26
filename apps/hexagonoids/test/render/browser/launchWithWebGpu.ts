import { type Browser, chromium, type Page } from 'playwright-core'

/** Any page on this address is made up by the test. WebGPU needs a page that counts as secure. */
export const ADDRESS = 'http://localhost/'

/** WebGPU in software, so that it needs no graphics card. */
const FLAGS = [
  '--enable-unsafe-webgpu',
  '--use-webgpu-adapter=swiftshader',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  // A Mac does not need these. On Linux, WebGPU does not reach the page without them.
  '--enable-features=Vulkan',
  '--use-vulkan=swiftshader',
  '--disable-vulkan-fallback-to-gl-for-testing',
  '--ignore-gpu-blocklist',
]

/** Start Chromium and check that it can show a picture. Without that, every test would fail in its own way. */
export async function launchWithWebGpu(): Promise<Browser> {
  const browser = await chromium.launch({ args: FLAGS })
  const problem = await tryRedCanvas(await browser.newPage())
  if (problem === undefined) return browser
  const version = browser.version()
  await browser.close()
  throw new Error(
    `Chromium ${version} on ${process.platform} draws nothing with WebGPU: ${problem}. ` +
      'What to try is in apps/hexagonoids/docs/testing.md.'
  )
}

/** What goes wrong with one red picture, or nothing. */
async function tryRedCanvas(page: Page): Promise<string | undefined> {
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
  if (middle === '255, 0, 0') return undefined
  return `there is an adapter, but the canvas shows ${middle} and not 255, 0, 0`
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
