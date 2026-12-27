/** Serves a finished build and keeps what it records: `serve.js <folder> [port]`. */
import { existsSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'

import { telemetryFolder } from './folder.js'
import { serveSite } from './site.js'

const [folder = '', port = '0'] = process.argv.slice(2)
if (!existsSync(join(folder, 'index.html'))) {
  console.error(`There is no finished build in "${folder}".`)
  process.exit(1)
}
const server = await serveSite(folder, Number(port))
const { port: chosen } = server.address() as AddressInfo
console.log(`http://localhost:${chosen}
What the pages record goes to ${telemetryFolder()}
Ctrl+C stops it.`)
