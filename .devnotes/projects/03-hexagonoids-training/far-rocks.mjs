// Makes the two trial versions of what agents see, in builds/: `visible` shows far rocks with a closeness below 0, and
// `sight` counts closeness from 1 at the ship to 0 at the edge of sight. They are the built environment with a few lines changed.
import { cpSync, readFileSync, writeFileSync } from 'node:fs'

const from = new URL(
  '../../../packages/hexagonoids-environment/dist/esm',
  import.meta.url
).pathname
const change = (name, changes) => {
  const to = new URL(`builds/${name}`, import.meta.url).pathname
  cpSync(from, to, { recursive: true })
  const file = `${to}/encoding/collectObservations.js`
  let code = readFileSync(file, 'utf8')
  for (const [old, now] of changes) {
    if (!code.includes(old)) throw new Error(`The build has changed: ${old}`)
    code = code.replaceAll(old, now)
  }
  writeFileSync(file, code)
}
change('visible', [
  ['hit.proximity = 0;', 'hit.proximity = 0;\n\t\thit.filled = false;'],
  [
    'slot.proximity = proximity;',
    'slot.proximity = proximity;\n\tslot.filled = true;',
  ],
  [
    'to.proximity = from.proximity;',
    'to.proximity = from.proximity;\n\t\t\tto.filled = from.filled;',
  ],
  [
    'if (proximity > first.proximity)',
    'if (!first.filled || proximity > first.proximity)',
  ],
  [
    'if (proximity > slot.proximity)',
    'if (!slot.filled || proximity > slot.proximity)',
  ],
  [
    'if ((lidar[base + i]?.proximity ?? 0) === 0) return true;',
    'if (!lidar[base + i]?.filled) return true;',
  ],
])
change('sight', [
  [
    'const proximity = proximityOf(rock, rockRadius);\n\tif (proximity <= -1) return;',
    'const proximity = 1 - Math.max(0, Math.sqrt(rock.localX * rock.localX + rock.localY * rock.localY) - UNIT_SHIP_RADIUS - rockRadius) / SIGHT_ORTHO;\n\tif (proximity <= 0) return;',
  ],
  [
    'const SOI_DOT_THRESHOLD',
    'const SIGHT_ORTHO = Math.sin(SOI_ANGULAR_RADIUS);\nconst SOI_DOT_THRESHOLD',
  ],
])
