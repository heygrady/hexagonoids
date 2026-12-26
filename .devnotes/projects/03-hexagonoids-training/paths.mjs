// node paths.mjs <out.svg> "<label>=<experiment>/<condition>" ...
// Pictures of how pilots fly: a column for each pilot, with flights of the first three seeds, next to the rule-based pilot.
// The globe is rolled out under the ship, so a straight line is a flight straight ahead, and all panels have one scale.
import { writeFileSync } from 'node:fs'
import { fly, STEP } from './flight.mjs'
import { engine, rule } from './pilots.mjs'
import { load, othersOf, pilot } from './train.mjs'
const SECONDS = 20,
  FLIGHTS = 3,
  PANEL = 230,
  GAP = 16,
  LEFT = 24,
  TOP = 132,
  // Pixels for a degree on the globe.
  SCALE = 1.5,
  INK = '#191919',
  SOFT = '#666666',
  BLUE = '#257de0',
  ORANGE = '#f47230',
  RED = '#ec4647'
const { min, max, hypot, abs } = Math
const deg = (r) => (r * 180) / Math.PI
/** The first flight of a pilot in a game, from the moment it comes in: its places on the ground, its shots and its hits. */
const record = (create, seed, others) => {
  const path = [[0, 0]],
    shots = [],
    hits = []
  let shipId,
    was,
    ex,
    ey,
    score = 0,
    fired = null,
    ended = false
  const trace = (state, player) => {
    const ship = state.ships.get(player.shipId)
    if (ended || !ship) return
    if (shipId === undefined) {
      shipId = ship.id
      score = player.score
      const a = engine.getShipAxes(ship)
      ex = [a.rightX, a.rightY, a.rightZ]
      ey = [a.forwardX, a.forwardY, a.forwardZ]
      was = [ship.x, ship.y, ship.z]
    }
    if (ship.id !== shipId || path.length * STEP > SECONDS * 1000) {
      ended = ship.id !== shipId ? 'crash' : 'time'
      return
    }
    const p = [ship.x, ship.y, ship.z],
      dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
      // Take the two arrows of the paper along to the new place.
      carry = (e) => {
        const k = dot(e, p),
          f = e.map((v, i) => v - k * p[i]),
          n = hypot(...f)
        return f.map((v) => v / n)
      },
      step = p.map((v, i) => v - was[i]),
      [x, y] = path.at(-1)
    path.push([x + deg(dot(step, ex)), y - deg(dot(step, ey))])
    ex = carry(ex)
    ey = carry(ey)
    was = p
    if (ship.firedAt !== fired) {
      fired = ship.firedAt
      const a = engine.getShipAxes(ship),
        nose = [a.forwardX, a.forwardY, a.forwardZ]
      if (fired != null)
        shots.push([...path.at(-1), dot(nose, ex), -dot(nose, ey)])
    }
    if (player.score > score) hits.push(path.at(-1))
    score = player.score
  }
  const r = fly(create, seed, { others, seconds: 60, trace })
  return {
    path,
    shots,
    hits,
    crash: ended === 'crash' || (!ended && r.deaths > 0),
  }
}
const [out, ...columns] = process.argv.slice(2)
const pilots = [{ label: 'Rule-based', create: rule, others: 2 }]
for (const column of columns) {
  const [label, where] = column.split('='),
    [experiment, condition] = where.split('/'),
    [champion] = await load(experiment, condition)
  pilots.push({
    label,
    create: pilot(champion.o, champion),
    others: othersOf(champion.o),
  })
}
const W = LEFT * 2 + pilots.length * PANEL + (pilots.length - 1) * GAP,
  H = TOP + FLIGHTS * (PANEL + GAP) + 24,
  f = (v) => v.toFixed(1),
  svg = []
pilots.forEach(({ label, create, others }, c) => {
  const x0 = LEFT + c * (PANEL + GAP)
  svg.push(
    `<text x="${x0}" y="${TOP - 26}" font-size="15" font-weight="600" fill="${INK}">${label}</text>`,
    `<text x="${x0}" y="${TOP - 9}" font-size="12" fill="${SOFT}">${others ? 'arena, 2 others' : 'alone in Play'}</text>`
  )
  for (let i = 0; i < FLIGHTS; i++) {
    const { path, shots, hits, crash } = record(create, `picture-${i}`, others),
      y0 = TOP + i * (PANEL + GAP),
      xs = path.map((p) => p[0]),
      ys = path.map((p) => p[1]),
      mx = (min(...xs) + max(...xs)) / 2,
      my = (min(...ys) + max(...ys)) / 2,
      // The scale stays the same. A longer flight leaves its panel.
      at = ([x, y]) => [
        x0 + PANEL / 2 + (x - mx) * SCALE,
        y0 + PANEL / 2 + (y - my) * SCALE,
      ],
      line = path
        .filter((_, k) => k % 3 === 0 || k === path.length - 1)
        .map((p) => at(p).map(f).join(',')),
      [sx, sy] = at(path[0]),
      [zx, zy] = at(path.at(-1))
    svg.push(
      `<clipPath id="p${c}-${i}"><rect x="${x0}" y="${y0}" width="${PANEL}" height="${PANEL}"/></clipPath>`,
      `<rect x="${x0}" y="${y0}" width="${PANEL}" height="${PANEL}" fill="#f9f9f9"/>`,
      `<g clip-path="url(#p${c}-${i})">`,
      `<path d="${shots
        .map(([x, y, dx, dy]) => {
          const [a, b] = at([x, y])
          return `M${f(a)},${f(b)}l${f(dx * 13)},${f(dy * 13)}`
        })
        .join('')}" stroke="#c2c2c2" stroke-width="1" fill="none"/>`,
      `<polyline points="${line.join(' ')}" fill="none" stroke="${BLUE}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`,
      `<circle cx="${f(sx)}" cy="${f(sy)}" r="4" fill="#ffffff" stroke="${BLUE}" stroke-width="2"/>`,
      ...hits.map((p) => {
        const [x, y] = at(p)
        return `<circle cx="${f(x)}" cy="${f(y)}" r="4" fill="${ORANGE}" stroke="#f9f9f9" stroke-width="1.5"/>`
      }),
      crash
        ? `<path d="M${f(zx - 5)},${f(zy - 5)}l10,10m0,-10l-10,10" stroke="${RED}" stroke-width="2.5" stroke-linecap="round"/>`
        : '',
      `</g>`,
      `<text x="${x0 + 8}" y="${y0 + PANEL - 9}" font-size="11" fill="${SOFT}">${((path.length * STEP) / 1000).toFixed(0)} s, ${shots.length} shots, ${hits.length} hits${crash ? ', crash' : ''}</text>`
    )
  }
})
const keyY = 68,
  key = [
    [
      `<circle cx="0" cy="-4" r="4" fill="#fff" stroke="${BLUE}" stroke-width="2"/><path d="M4,-4h18" stroke="${BLUE}" stroke-width="2"/>`,
      'path, from the ring',
      28,
    ],
    [`<path d="M0,-4h13" stroke="#c2c2c2"/>`, 'a shot, and which way', 20],
    [
      `<circle cx="4" cy="-4" r="4" fill="${ORANGE}"/>`,
      'where it was when it hit something',
      14,
    ],
    [
      `<path d="M0,-9l10,10m0,-10l-10,10" stroke="${RED}" stroke-width="2.5"/>`,
      'crash',
      16,
    ],
    [
      `<path d="M0,-4h${16 * SCALE}M0,-8v8M${16 * SCALE},-8v8" stroke="${INK}"/>`,
      'how far a bullet flies',
      16 * SCALE + 7,
    ],
  ]
let kx = LEFT
const legend = key.map(([mark, text, width]) => {
  const g = `<g transform="translate(${kx},${keyY})">${mark}<text x="${width}" y="0" font-size="12" fill="${SOFT}">${text}</text></g>`
  kx += width + text.length * 6.2 + 20
  return g
})
writeFileSync(
  out,
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Helvetica, Arial, sans-serif"><rect width="${W}" height="${H}" fill="#ffffff"/>
<text x="${LEFT}" y="36" font-size="18" font-weight="600" fill="${INK}">How each pilot flies: the first ${SECONDS} seconds of three flights</text>
${legend.join('\n')}
${svg.join('\n')}
</svg>
`
)
