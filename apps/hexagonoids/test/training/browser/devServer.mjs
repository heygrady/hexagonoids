// Runs the site's dev server as if for the first time, and sends its address to the parent process.
// node devServer.mjs <empty folder for Vite's cache>
import { fileURLToPath } from 'node:url'

import { dev } from 'astro'

const [cacheDir] = process.argv.slice(2)
const server = await dev({
  root: fileURLToPath(new URL('../../..', import.meta.url)),
  devToolbar: { enabled: false },
  server: { host: '127.0.0.1', port: 4410 },
  vite: { cacheDir },
})
process.send?.(server.address.port)
